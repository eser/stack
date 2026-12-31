#!/usr/bin/env bash
# Exercise the production report and upload step without credentials or a release.
set -euo pipefail
cd "$(dirname "$0")"
report=$(jq -rsf pipeline-timings.jq <<'JSON'
{"created_at":"2026-01-01T00:00:00Z","run_attempt":1}
{"jobs":[
  {"name":"Build","started_at":"2026-01-01T00:00:02Z","completed_at":"2026-01-01T00:00:12Z","conclusion":"success"},
  {"name":"Skipped","conclusion":"skipped"}
]}
{"jobs":[
  {"name":"Check","started_at":"2026-01-01T00:00:03Z","completed_at":"2026-01-01T00:00:08Z","conclusion":"failure",
   "steps":[{"name":"Test","started_at":"2026-01-01T00:00:04Z","completed_at":"2026-01-01T00:00:08Z","conclusion":"failure"}]}
]}
JSON
)
grep -Fq 'Elapsed **12s** · First runner **2s** · Total runner time **15s**' <<< "$report"
grep -Fq '| Check | Test | failure | 4s |' <<< "$report"
if grep -Fq '| Skipped |' <<< "$report"; then exit 1; fi

scripts=$PWD
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
# Keep the step inline in build.yml so old tags can resume without a new script.
sed -n '/^      - name: Upload to GitHub Release$/,/^        env:$/p' ../workflows/build.yml |
  sed -n 's/^          //p' > "$scratch/upload.sh"
cd "$scratch"
test -s upload.sh
mkdir binaries
echo 1.0.0 > VERSION
echo sums > binaries/SHA256SUMS.txt
for file in binaries/{a,b,c}.tar.gz binaries/d.zip; do
  echo archive > "$file"
  echo signature > "$file.bundle"
done

cat > timeout <<'MOCK'
#!/usr/bin/env bash
set -eu
[[ "$*" == "180 gh release upload v1.0.0 --clobber binaries/"* ]]
file=${7#binaries/}
echo "+ $file" >> calls
/bin/sleep 0.1
echo "- $file" >> calls
if [[ "$file" == a.tar.gz ]]; then
  [[ "$MODE" == transient && -f retried ]] && exit 0
  touch retried
  exit 1
fi
MOCK
printf '#!/bin/sh\nexit 0\n' > sleep
chmod +x timeout sleep
export PATH="$PWD:$PATH"
MODE=transient bash upload.sh > retries
test "$(grep -c '^+ a.tar.gz$' calls)" -eq 2
test "$(grep -c '^+ ' calls)" -eq 10
awk '/^\+/ {active++; if (active > peak) peak=active} /^-/ {active--}
     END {exit !(peak > 1 && peak <= 4 && active == 0)}' calls
: > calls
if MODE=permanent bash upload.sh > errors; then exit 1; fi
grep -Fq '::error::giving up on binaries/a.tar.gz' errors
test "$(grep -c '^+ a.tar.gz$' calls)" -eq 3
test "$(grep -c '^+ ' calls)" -eq 11

# Only a successful main push for the exact commit and all required jobs counts.
export GITHUB_REPOSITORY=example/repo GITHUB_SHA=abc123
cat > gh <<'MOCK'
#!/bin/sh
case "$2" in
  */workflows/build.yml/runs*) cat runs.json ;;
  */runs/10/attempts/1/jobs*) cat jobs.json ;;
  *) exit 1 ;;
esac
MOCK
chmod +x gh
cat > trusted.json <<'JSON'
{"workflow_runs":[{"id":10,"run_attempt":1,"event":"push","head_branch":"main","head_sha":"abc123",
"path":".github/workflows/build.yml","repository":{"full_name":"example/repo"},
"head_repository":{"full_name":"example/repo"},"status":"completed","conclusion":"success"}]}
JSON
jq -n '{jobs:(["Validate (conventions)", "Validate (typescript)", "Validate (go-lint)",
  "Validate (go-tests)", "Release Preflight", "Mux Sessions (no JS runtime)"] |
  map({name:.,head_sha:"abc123",status:"completed",conclusion:"success"}))}' > jobs.json
cp trusted.json runs.json
test "$(bash "$scripts/trusted-main.sh")" = "10/attempts/1"
for change in 'head_sha="old"' 'status="in_progress"' 'head_branch="other"' 'conclusion="failure"' \
              'head_repository.full_name="fork/repo"' 'path="another.yml"' 'event="pull_request"'; do
  jq ".workflow_runs[0].$change" trusted.json > runs.json
  if bash "$scripts/trusted-main.sh"; then exit 1; fi
done
echo '{"workflow_runs":[]}' > runs.json
if bash "$scripts/trusted-main.sh"; then exit 1; fi
cp trusted.json runs.json
echo '{"jobs":[]}' > jobs.json
if bash "$scripts/trusted-main.sh"; then exit 1; fi

# A five-minute main run is over budget. The same duration is fine on
# a fresh tag, and a retry should have no budget at all.
cat > sample.json <<'JSON'
{"event":"push","created_at":"2026-01-01T00:00:00Z","run_started_at":"2026-01-01T00:00:01Z","run_attempt":1}
{"jobs":[{"name":"Validate","started_at":"2026-01-01T00:00:02Z","completed_at":"2026-01-01T00:05:00Z","conclusion":"success"}]}
JSON
summary() {
  GITHUB_REF="$1" jq -rsf "$scripts/pipeline-timings.jq" sample.json
}
grep -Fq '[!WARNING]' <<< "$(summary refs/heads/main)"
release=$(summary refs/tags/v1.0.0)
grep -Fq 'under 600s' <<< "$release"
if grep -Fq '[!WARNING]' <<< "$release"; then exit 1; fi
sed 's/"run_attempt":1/"run_attempt":2/' sample.json > retry.json
mv retry.json sample.json
grep -Fq 'No budget comparison' <<< "$(summary refs/heads/main)"
