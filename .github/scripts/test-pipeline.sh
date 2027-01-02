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
# A cold group can reuse a sibling without competing for its immutable key.
(
  cd "$scratch"
  mkdir -p .github/scripts pkg/@eserstack/ajan
  touch go.mod go.sum pkg/@eserstack/ajan/{go.mod,go.sum}
  cp "$scripts"/go-{mux.txt,conventions.txt,plan.jq,tests.sh,test-runner.sh} .github/scripts/
  export RUNNER_OS=Linux RUNNER_ARCH=ARM64
  cache_keys() {
    GROUP="$1" GITHUB_OUTPUT="$PWD/$2" bash "$scripts/../actions/go-build-cache/keys.sh"
  }
  for group in mux conventions go-tests-1 go-tests-2; do
    cache_keys "$group" "$group.keys"
  done
  test "$(grep -h '^key=' *.keys | sort -u | wc -l)" -eq 4
  test "$(grep -h '^shared=' *.keys | sort -u | wc -l)" -eq 1
  test "$(grep -hE '^objects=|^modules=' *.keys | sort -u | wc -l)" -eq 2
  echo "new-package" >> .github/scripts/go-mux.txt
  cache_keys mux new-mux
  cache_keys conventions new-conventions
  cmp conventions.keys new-conventions
  if cmp -s mux.keys new-mux; then exit 1; fi
  grep -Fq "$(sed -n 's/^owner=/key=/p' mux.keys)" new-mux
  ImageOS=other cache_keys mux other-image
  if grep -Fq "$(grep '^shared=' mux.keys)" other-image; then exit 1; fi
  RUNNER_ARCH=X64 cache_keys mux other-arch
  if grep -Fq "$(grep '^shared=' mux.keys)" other-arch; then exit 1; fi
)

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

# Both workers must use the same live package list, even on a cold start.
cat > packages <<'LIST'
. a
. b
. c
pkg/@eserstack/ajan bridge
LIST
echo '{"a":1000,"b":700,"c":200,"obsolete":9999}' > seed.json
plan() {
  jq -Rn --slurpfile seed seed.json --argjson recent "$1" -f "$scripts/go-plan.jq"
}
unset GO_TEST_PROFILE ESER_GO_CONVENTIONS_PACKAGES ESER_GO_MUX_PACKAGES ESER_GO_CONVENTIONS_BRIDGE
ESER_GO_MUX_PACKAGES=a ESER_GO_CONVENTIONS_BRIDGE=pkg/@eserstack/ajan plan '{}' < packages |
  jq -e '([.[].packages[].pkg] | sort) == ["b","c"]' >/dev/null
ESER_GO_MUX_PACKAGES=a plan '{}' < packages |
  jq -e '([.[].packages[].pkg] | sort) == ["b","bridge","c"]' >/dev/null
ESER_GO_MUX_PACKAGES="a b" ESER_GO_CONVENTIONS_PACKAGES=c plan '{}' < packages |
  jq -e '[.[].packages[].pkg] == ["bridge"]' >/dev/null
plan '{}' < packages > cold.json
jq -e 'map(.wall) == [1000,1200] and map(.ms) == [1000,1400] and
  ([.[].packages[].pkg] | sort) == ["a","b","bridge","c"]' cold.json >/dev/null
plan '{"c":3000}' < packages > warm.json
jq -e '.[0].packages[0].pkg == "c" and .[0].ms == 3000' warm.json >/dev/null
sort -r packages | plan '{"c":3000}' > reordered.json
cmp warm.json reordered.json
# One long package occupies one slot, not a whole runner.
printf '. a\n. b\n. c\n. d\n. e\n. f\n. g\n. h\n. i\n' |
  plan '{"a":5000,"b":500,"c":500}' |
  jq -e 'map(.wall) == [5000,1000] and map(.packages | length) == [4,5]' >/dev/null

# A cold build balances total work even when both runners have free slots.
printf '. a\n. b\n. c\n. d\n. e\n' |
  GO_TEST_PROFILE=cold plan '{"a":5000,"b":2000,"c":1000,"d":1000,"e":1000}' |
  jq -e 'map(.ms) == [5000,5000]' >/dev/null

# Both packages compile the release CLIs. Keep them apart even if the
# previous run would place them on the same runner by duration alone.
printf '. github.com/eser/stack/pkg/ajan/codebasefx\n. b\n. c\n. github.com/eser/stack/cmd/legacy-forwarder\n' |
  plan '{"github.com/eser/stack/pkg/ajan/codebasefx":900,"b":800,"c":700,"github.com/eser/stack/cmd/legacy-forwarder":600}' |
  jq -e 'all(.[]; [.packages[] | select(.pkg | startswith("github.com/"))] | length == 1)' >/dev/null

# History for the other profile cannot affect ordering or membership.
profiles='{"cold":{"a":1200,"b":600},"warm":{"a":500,"b":1500}}'
for profile in cold warm; do
  GO_TEST_PROFILE="$profile" plan "$profiles" < packages > "$profile.json"
  jq -e '([.[].packages[].pkg] | sort) == ["a","b","bridge","c"]' "$profile.json" >/dev/null
done
jq -e '.[0].packages[0].pkg == "a"' cold.json >/dev/null
jq -e '.[0].packages[0].pkg == "b"' warm.json >/dev/null
for profile in cold warm; do
  printf '. github.com/eser/stack/pkg/ajan/codebasefx\n. github.com/eser/stack/cmd/legacy-forwarder\n. github.com/eser/stack/cmd/noskills\n' |
    GO_TEST_PROFILE="$profile" plan '{"github.com/eser/stack/pkg/ajan/codebasefx":500,"github.com/eser/stack/cmd/legacy-forwarder":500}' |
    jq -e 'all(.[]; [.packages[] | select(.pkg | test("/(noskills|codebasefx)$"))] | length == 1)' >/dev/null
done

# Keep all release subprocesses on the shard seeded by preflight.
for profile in cold warm; do
  printf '. github.com/eser/stack/%s\n' pkg/ajan/codebasefx cmd/legacy-forwarder cmd/noskills pkg/ajan/workflowfx pkg/ajan/muxfx |
    ESER_GO_RUNNER_LAYOUT=shared GO_TEST_PROFILE="$profile" plan '{}' |
    jq -e '.[0].packages | map(.pkg | split("/")[-1]) | sort == ["codebasefx","legacy-forwarder","noskills","workflowfx"]' >/dev/null
done

# Equal observed cold costs must not penalize the fixture runner.
printf '. a\n. b\n. c\n. d\n' |
  ESER_GO_RUNNER_LAYOUT=shared GO_TEST_PROFILE=cold plan '{"a":500,"b":500,"c":500,"d":500}' |
  jq -e 'map(.ms) == [1000,1000]' >/dev/null

# A serial bridge occupies the whole runner after its root tests.
printf '. a\n. b\n. c\n. d\n. e\n. f\n. g\n. h\n. i\n. j\nother bridge\n' |
  plan '{"a":500,"b":500,"c":500,"bridge":500}' |
  jq -e 'map(.wall) == [1000,1000] and map(.packages | length) == [6,5]' >/dev/null

# A slow outlier cannot move a package ahead of a larger median.
GO_TEST_PROFILE=cold plan '{"cold":{"a":[5,5000,7],"b":[20,40],"c":[1]}}' < packages |
  jq -e '([.[].packages[] | select(.pkg=="a" or .pkg=="b") | .ms] | sort) == [7,30]' >/dev/null
echo '[{"Mode":"link","Package":"a.test","TimeStart":"2027-01-01T23:59:59.900Z","TimeDone":"2027-01-02T00:00:00.100Z"}]' > graph
echo '{"Action":"pass","Package":"a","Elapsed":0.3}' |
  jq -ne --slurpfile graph graph -f "$scripts/go-cost.jq" |
  jq -e '.a == {build:200,test:300}' >/dev/null

# Simulate the two timing artifacts from one successful push.
cat > gh <<'MOCK'
#!/usr/bin/env bash
set -eu
if [ "$1" = api ]; then echo 42; exit 0; fi
test "$1 $2 $3" = "run download 42"
dir=${!#}
mkdir -p "$dir/go-times-v4-1" "$dir/go-times-v4-2"
echo '{"cold":{"a":[120]},"warm":{"a":[90]}}' > "$dir/go-times-v4-1/go-times-1.json"
if [ "$MODE" = missing ]; then exit 0; fi
if [ "$MODE" = moved ]; then
  echo '{"cold":{"a":[120]},"warm":{"b":[90]}}' > "$dir/go-times-v4-1/go-times-1.json"
  echo '{"cold":{"b":[300]},"warm":{"a":[70]}}' > "$dir/go-times-v4-2/go-times-2.json"
elif [ "$MODE" = overlap ]; then
  echo '{"cold":{"a":[310]},"warm":{}}' > "$dir/go-times-v4-2/go-times-2.json"
elif [ "$MODE" = invalid ]; then
  echo '{"cold":{"b":"invalid"},"warm":{}}' > "$dir/go-times-v4-2/go-times-2.json"
else
  echo '{"cold":{},"warm":{"b":[320]}}' > "$dir/go-times-v4-2/go-times-2.json"
fi
MOCK
chmod +x gh
export GITHUB_REPOSITORY=example/repo
test "$(MODE=valid bash "$scripts/go-history.sh")" = '{"cold":{"a":[120]},"warm":{"a":[90],"b":[320]}}'
MODE=moved bash "$scripts/go-history.sh" |
  jq -e '. == {"cold":{"a":[120],"b":[300]},"warm":{"a":[70],"b":[90]}}' >/dev/null
for mode in missing invalid overlap; do
  if MODE="$mode" bash "$scripts/go-history.sh"; then exit 1; fi
done

# Share one profile even when only one cache was restored. A partial
# retry may not replace its recorded flag or independently change plans.
(
  export GITHUB_RUN_ID=10 RUNNER_TEMP="$PWD" GITHUB_OUTPUT="$PWD/cache-output"
  printf '#!/bin/sh\ncat states.json\n' > gh
  for pair in warm-warm warm-cold cold-warm cold-cold; do
    jq -n --arg a "${pair%-*}" --arg b "${pair#*-}" \
      '{artifacts: (["go-plan","go-cache-go-tests-2-"+$b,"go-cache-go-tests-1-"+$a] | map({name:.,expired:false}))}' > states.json
    expected=cold
    if [[ "$pair" == warm-warm ]]; then expected=warm; fi
    test "$(bash "$scripts/go-cache-profile.sh" select)" = "$expected"
  done
  GITHUB_RUN_ATTEMPT=2 bash "$scripts/go-cache-profile.sh" publish 1
  test ! -s "$GITHUB_OUTPUT"
  echo '{"artifacts":[]}' > states.json
  GITHUB_RUN_ATTEMPT=1 GO_CACHE_HIT=true bash "$scripts/go-cache-profile.sh" publish 1
  grep -Fxq 'publish=true' "$GITHUB_OUTPUT"
  if bash "$scripts/go-cache-profile.sh" select 2>/dev/null; then exit 1; fi
)

# Exercise fresh observations, same-run retries and a changed warm assignment.
(
  export recent='{"cold":{"a":[120],"b":[140]},"warm":{"a":[70,80,90],"b":[60]}}'
  export scratch="$PWD" output="$PWD/record.json"
  sed -n '/^if .*GO_CACHE_HIT/,$p' "$scripts/go-tests.sh" > record.sh
  echo '{"a":100}' > record.json
  export RUNNER_TEMP="$scratch" GITHUB_RUN_ID=123
  GO_CACHE_HIT=true bash -e record.sh 1
  jq -e '. == {"cold":{"a":[120]},"warm":{"a":[80,90,100]}}' record.json >/dev/null
  echo '{"b":130}' > record.json
  GO_CACHE_HIT=false bash -e record.sh 1
  jq -e '. == {"cold":{"b":[140,130]},"warm":{"b":[60]}}' record.json >/dev/null
  cmp record.json go-cold-times/123-1.json
  echo '{"a":95}' > record.json
  GO_CACHE_HIT=true bash -e record.sh 1
  jq -e '. == {"cold":{"b":[140,130]},"warm":{"a":[80,90,95]}}' record.json >/dev/null
  echo '{"b":55}' > record.json
  GITHUB_RUN_ID=124 GO_CACHE_HIT=true bash -e record.sh 1
  jq -e '.cold.b == [140]' record.json >/dev/null
  echo '{"b":55}' > record.json
  GO_CACHE_HIT=true bash -e record.sh 1
  jq -e '. == {"cold":{"b":[140,130]},"warm":{"b":[60,55]}}' record.json >/dev/null
)

# Round-trip the peer cache without local tarball records or project state.
(
  export RUNNER_TEMP="$PWD/consumer-cache" CHECK_MACOS_FFI=true
  export ESER_PEER_CACHE="$RUNNER_TEMP/consumers"
  mkdir -p "$ESER_PEER_CACHE"/{metadata/v11/metadata,store/v11/{files,projects,file+eser.tgz}}
  touch "$ESER_PEER_CACHE"/{metadata/v11/metadata/peer,store/v11/{index.db,files/content,projects/lock,file+eser.tgz/tarball-integrity}}
  pnpm() { test "$1" = install; }
  sed -n '/^if .*ESER_PEER_CACHE/,/^fi$/ { p; /^fi$/q; }' "$scripts/../../etc/scripts/check-eser-peers.sh" > pack.sh
  source pack.sh
  wait "$pack"
  pnpm() {
    echo "$3" >> peer-calls
    test "$3" = --prefer-offline
  }
  source pack.sh
  test "$(cat peer-calls)" = "$(printf '%s\n' --offline --prefer-offline)"
  mv "$ESER_PEER_CACHE" "$RUNNER_TEMP/source"
  sed -n '/^  if .*consumers.tar/,/^  fi$/p' "$scripts/laroux-native.sh" > restore.sh
  source restore.sh
  wait "$unpack"
  test -f "$ESER_PEER_CACHE/metadata/v11/metadata/peer"
  test -f "$ESER_PEER_CACHE/store/v11/files/content"
  test -f "$ESER_PEER_CACHE/store/v11/index.db"
  test ! -e "$ESER_PEER_CACHE/store/v11/projects"
  test ! -e "$ESER_PEER_CACHE/store/v11/file+eser.tgz"
)

# The macOS batch leaves the native bridge alone and honors custom hooks.
(
  mkdir -p batch/{bridge,custom,hooks,empty,plain}
  cd batch
  entry="$scripts/../../etc/scripts/build-laroux-libraries.ts"
  echo '{"name":"@eserstack/ajan","scripts":{"build":"native"}}' > bridge/package.json
  echo '{"name":"custom","scripts":{"build":"custom"}}' > custom/package.json
  echo '{"name":"hooks","scripts":{"build":"node ../../../etc/scripts/build-library.ts","postbuild":"copy"}}' > hooks/package.json
  echo '{"name":"empty"}' > empty/package.json
  echo '{"name":"plain","scripts":{"build":"node ../../../etc/scripts/build-library.ts"}}' > plain/package.json
  cat > pnpm <<'MOCK'
#!/bin/sh
set -eu
test "$*" = "run build"
basename "$PWD" >> ../calls
test "${FAIL_PACKAGE:-}" != "${PWD##*/}"
MOCK
  chmod +x pnpm
  export PATH="$PWD:$PATH"
  node "$entry" {empty,bridge,custom,hooks}/package.json
  test "$(sort calls)" = "$(printf '%s\n' custom hooks)"
  if FAIL_PACKAGE=custom node "$entry" custom/package.json 2>/dev/null; then exit 1; fi
  if node "$entry" plain/package.json 2>error.log; then exit 1; fi
  grep -Fq 'no tsconfig.build.json' error.log
)

# Exercise the workflow steps without a network or real credentials.
(
  workflow="$scripts/../workflows/build.yml"
  # CI shards rely on the required matrix job to vet both modules.
  grep -Eq 'group: .*go-lint' "$workflow"
  sed -n '/group: go-lint/,+4p' "$scripts/../../.eser/manifest.yml" > go-check.txt
  grep -Fq 'go vet ./... && go build ./...' go-check.txt
  grep -Fq 'cd pkg/@eserstack/ajan && go vet ./...' go-check.txt
  extract_step() {
    sed -n "/^      - name: $1/,/^$/p" "$workflow" |
      sed '1,/^        run: |$/d; s/^          //'
  }
  (
    export GROUP=conventions RESUME_TAG="" RUNNER_TEMP="$PWD"
    export ESER_GO_CONVENTIONS_PACKAGES="a b" ESER_GO_CONVENTIONS_BRIDGE=bridge
    extract_step 'Run validation' > conventions.sh
    cat > go <<'MOCK'
#!/usr/bin/env bash
case "$*" in
  "build -race modernc.org/libc net/http") task=deps ;;
  "test -race -count=1 -vet=off -ldflags=-w a b") task=suite ;;
  "-C bridge test -race -count=1 -vet=off -ldflags=-w ./...") task=bridge ;;
  "workflows run -e precommit --group conventions") task=validators ;;
  *) exit 1 ;;
esac
echo "$task" >> completed
test "$task" != "${FAIL_TASK:-}"
MOCK
    chmod +x go
    cp go eser
    for task in pass suite bridge validators; do
      : > completed
      result=pass
      FAIL_TASK="$task" bash conventions.sh || result=fail
      if [[ "$task" == pass ]]; then test "$result" = pass; else test "$result" = fail; fi
      test "$(sort completed)" = "$(printf '%s\n' bridge suite validators)"
    done
    # A cold main push builds only shared dependencies before the three checks.
    : > completed
    extract_step 'Warm shared conventions' > early.sh
    bash early.sh
    test "$(cat completed)" = deps
    : > completed
    bash conventions.sh
    test "$(sort completed)" = "$(printf '%s\n' bridge suite validators)"
    extract_step 'Prepare the conventions CLI' > prepare-cli.sh
    mkdir shared-cli
    cp go shared-cli/eser
    RESTORED=success bash prepare-cli.sh
    test -x eser
    cmp go eser
    printf '#!/bin/sh\necho "$*" > fallback-build\n' > go
    RESTORED=failure bash prepare-cli.sh
    grep -Fq 'build -race' fallback-build
  )
  # The offline checks and the real preflight are independent required gates.
  (
    extract_step 'Run release preflight and offline' > combined.sh
    for task in test-pipeline preflight; do
      printf '#!/bin/sh\necho "%s" >> completed\ntest "$FAIL_TASK" != "%s"\n' "$task" "$task" > ".github/scripts/$task.sh"
    done
    for task in pass test-pipeline preflight; do
      : > completed
      result=pass
      FAIL_TASK="$task" bash combined.sh || result=fail
      if [[ "$task" == pass ]]; then test "$result" = pass; else test "$result" = fail; fi
      test "$(sort completed)" = "$(printf '%s\n' preflight test-pipeline)"
    done
  )
  # The complete suite inherits Node. The targeted race and pure Go
  # tests must all run without it, even if the other suite fails.
  (
    export RUNNER_TEMP="$PWD"
    mkdir -p mux-bin mux-node
    cp "$scripts/go-mux.txt" .github/scripts/
    touch mux-node/node
    chmod +x mux-node/node
    cat > mux-bin/go <<'MOCK'
#!/usr/bin/env bash
set -eu
case "$*" in
  "test -race -count=1 -vet=off -ldflags=-w github.com/"*) task=full ;;
  "test -race"*) task=race ;;
  "build "*)
    if [[ -z "$RESUME_TAG" ]]; then
      [[ "$*" == *"./cmd/noskills-server ./cmd/noskills" ]]
    else
      [[ "$*" == *"./cmd/noskills-server" ]]
    fi
    task=server ;;
  *shellfx/pty*) task=pty ;;
  *noskillsserverfx*) task=terminal ;;
  *) exit 1 ;;
esac
if [[ "$task" == full ]]; then
  command -v node >/dev/null
elif command -v node >/dev/null; then
  exit 1
elif [[ "$task" != race ]]; then
  test "$CGO_ENABLED" = 0
fi
echo "$task" >> completed
test "$task" != "$FAIL_TASK"
MOCK
    chmod +x mux-bin/go
    export PATH="$PWD/mux-node:$PWD/mux-bin:$PATH"
    sed -n '/^      - name: Run Mux Sessions/,/^          exit /p' "$workflow" |
      sed '1,/^        run: |$/d; s/^          //' > mux.sh
    for task in pass full race server pty terminal; do
      : > completed
      result=pass
      RESUME_TAG="" FAIL_TASK="$task" bash mux.sh >/dev/null || result=fail
      if [[ "$task" == pass ]]; then test "$result" = pass; else test "$result" = fail; fi
      test "$(sort completed)" = "$(printf '%s\n' full pty race server terminal)"
    done
    : > completed
    RESUME_TAG=v6.0.0 FAIL_TASK=full bash mux.sh >/dev/null
    test "$(sort completed)" = "$(printf '%s\n' pty race server terminal)"
  )
  # A complete macOS store needs no network. On a miss the lockfile stays frozen.
  (
    export RUNNER_TEMP="$scratch/workspace"
    pnpm() {
      echo "$*" >> calls
      [[ "$*" == *--prefer-offline ]] || test "$offline" = hit
    }
    for offline in hit miss; do
      : > calls
      (export RESTORED=true SAVE=true; source "$scripts/../actions/setup-js/install.sh")
      test -s "$RUNNER_TEMP/workspace-store.tar"
      grep -q 'install --frozen-lockfile .* --offline --frozen-store' calls
      if [ "$offline" = hit ]; then
        test "$(wc -l < calls)" -eq 1
      else
        grep -q -- '--prefer-offline' calls
      fi
    done
  )
  # Both consumers must complete and either failure must fail the macOS job.
  (
    sed -n '/^      - name: Verify packed laroux/,/^          exit /p' "$scripts/../workflows/laroux-smoke.yml" |
      sed '1,/^        run: |$/d; s/^          //' > consumers.sh
    export ESER_AJAN_LIB_PATH=/native/lib.dylib
    mkdir consumers
    export PATH="$PWD/consumers:$PATH"
    cat > consumers/node <<'MOCK'
#!/bin/sh
set -eu
test "$ESER_AJAN_WASM" = disabled
test "$ESER_AJAN_LIB_PATH" = /native/lib.dylib
test "$*" = "etc/scripts/preflight-npm-consumer.ts --require-native --built"
echo ffi >> completed
test "$FAIL_TASK" != ffi
MOCK
    chmod +x consumers/node
    cat > .github/scripts/laroux-smoke.sh <<'MOCK'
set -eu
test -z "${ESER_AJAN_LIB_PATH:-}"
test "$1" = verify
echo app >> completed
test "$FAIL_TASK" != app
MOCK
    for task in pass app ffi; do
      : > completed
      result=pass
      FAIL_TASK="$task" bash consumers.sh || result=fail
      if [[ "$task" == pass ]]; then test "$result" = pass; else test "$result" = fail; fi
      test "$(sort completed)" = "$(printf '%s\n' app ffi)"
    done
  )
  # macOS restores tools before Go setup. Never accept a failed install.
  (
    export RUNNER_TEMP="$scratch/mac" HOME="$scratch/mac/home" RUNNER_TOOL_CACHE="$scratch/mac/tools"
    export GITHUB_ENV="$RUNNER_TEMP/env" GITHUB_PATH="$RUNNER_TEMP/path"
    cd "$(mktemp -d "$scratch/mac-test.XXXXXX")"
    echo 26.0.0 > .node-version
    bin="$HOME/setup-pnpm/bin"
    node="$RUNNER_TOOL_CACHE/node/26.0.0/$(uname -m)/bin"
    mkdir -p "$bin" "$node" .github/actions/setup-js
    cp "$scripts/../actions/setup-js/install.sh" .github/actions/setup-js/
    printf '%s\n' "$bin" "$bin" > "$HOME/setup-pnpm/ci-paths"
    printf '#!/bin/sh\ncase "$2" in process.*) echo 26.0.0;; *) echo pnpm@11.0.0;; esac\n' > "$node/node"
    printf '#!/bin/sh\nif [ "$1" = --version ]; then echo 11.0.0; else exit "$INSTALL_STATUS"; fi\n' > "$bin/pnpm"
    chmod +x "$node/node" "$bin/pnpm"
    tar -cf "$RUNNER_TEMP/workspace-store.tar" .node-version
    bash "$scripts/laroux-workspace.sh" pack
    for result in 0 1; do
      mv "$HOME/setup-pnpm" "$RUNNER_TEMP/original-$result"
      INSTALL_STATUS="$result" bash "$scripts/laroux-workspace.sh" start
      code=0
      bash "$scripts/laroux-workspace.sh" wait || code=$?
      test "$code" = "$result"
      mv "$RUNNER_TEMP/laroux-workspace" "$RUNNER_TEMP/done-$result"
    done
    grep -Fxq "$bin" "$GITHUB_PATH"
  )
  # A failure on either side of a parallel pair must fail the step. Use
  # the real shell blocks, including the Windows job's Git Bash steps.
  (
    export RUNNER_TEMP="$PWD"
    cat > go <<'MOCK'
#!/usr/bin/env bash
set -eu
case "$1" in
  -C) test "$CGO_ENABLED" = 1; task="bridge-$3" ;;
  build)
    if [ "$2" = -race ]; then task=cli; else
      test "$CGO_ENABLED" = 0
      [[ "$GOFLAGS" == *-trimpath* ]]
      task=server
    fi ;;
  test)
    test "$2" = -c && test "$3" = -o || exit 1
    task=installer-build
    cat > "$4" <<'EXE'
#!/usr/bin/env bash
set -eu
test "$ESER_INSTALL_PS1_DRY_RUN" = 1
test "$PWD" = "$RUNNER_TEMP/cmd/noskills"
test -f "$RUNNER_TEMP/installed"
test "$*" = "-test.count=1 -test.run TestInstallPs1 -test.v -test.timeout=10m"
echo installer >> "$RUNNER_TEMP/completed"
test "${FAIL_TASK:-}" != installer
EXE
    chmod +x "$4" ;;
  *) exit 1 ;;
esac
echo "$task" >> completed
test "$task" != "${FAIL_TASK:-}"
MOCK
    chmod +x go
    # Forward the command without a timer and use real sleep for the handoff.
    printf '#!/bin/sh\nif [ "$FAIL_TASK" = timeout ]; then exit 124; fi\nshift\nexec "$@"\n' > timeout
    chmod +x timeout
    printf '#!/bin/sh\n/bin/sleep 0.01\n' > sleep
    for mode in pass cli timeout; do
      export RUNNER_TEMP="$PWD/runner-$mode"
      mkdir -p "$RUNNER_TEMP"
      FAIL_TASK="$mode" bash "$scripts/go-test-runner.sh" start
      status=0
      bash "$scripts/go-test-runner.sh" wait || status=$?
      case "$mode:$status" in
        pass:0|cli:1|timeout:124) ;;
        *) echo "Unexpected build result for $mode ($status)" >&2; exit 1 ;;
      esac
    done
    (
      mkdir ts-bin
      export PATH="$PWD/ts-bin:$PATH" GITHUB_REF=refs/heads/main GITHUB_EVENT_NAME=push
      cat > ts-bin/go <<'MOCK'
#!/usr/bin/env bash
set -eu
test "$FAIL_TASK" != cli
test "$3" = -o
touch "$4"
MOCK
      cat > ts-bin/make <<'MOCK'
#!/usr/bin/env bash
set -eu
test "$*" = "-j2 ajan-lib ajan-wasm"
test "$FAIL_TASK" != native
MOCK
      chmod +x ts-bin/go ts-bin/make
      for mode in pass cli native; do
        export RUNNER_TEMP="$PWD/ts-$mode"
        mkdir "$RUNNER_TEMP"
        FAIL_TASK="$mode" bash "$scripts/go-test-runner.sh" start typescript
        cli=pass
        bash "$scripts/go-test-runner.sh" wait-cli || cli=fail
        if [[ "$mode" = cli ]]; then test "$cli" = fail; else test "$cli" = pass; fi
        result=pass
        bash "$scripts/go-test-runner.sh" wait || result=fail
        if [[ "$mode" == pass ]]; then test "$result" = pass; else test "$result" = fail; fi
      done
      # Preflight needs the CLI but must not build TypeScript fixtures.
      export RUNNER_TEMP="$PWD/preflight-cli"
      mkdir "$RUNNER_TEMP"
      FAIL_TASK=native bash "$scripts/go-test-runner.sh" start preflight
      bash "$scripts/go-test-runner.sh" wait
      export RUNNER_TEMP="$PWD/ts-pr"
      mkdir "$RUNNER_TEMP"
      GITHUB_EVENT_NAME=pull_request FAIL_TASK=native bash "$scripts/go-test-runner.sh" start typescript
      bash "$scripts/go-test-runner.sh" wait
    )
    (
      export RUNNER_TEMP="$PWD/race-runner"
      mkdir "$RUNNER_TEMP"
      export PATH="$RUNNER_TEMP:$PATH"
      printf '#!/bin/sh\necho "$*" > race-build\n' > "$RUNNER_TEMP/go"
      chmod +x "$RUNNER_TEMP/go"
      bash "$scripts/go-test-runner.sh" start
      bash "$scripts/go-test-runner.sh" wait
      grep -Fq 'build -race' race-build
      if grep -q noskills race-build; then exit 1; fi
    )
    # A CLI-only handoff must not mark unfinished native work as ready.
    (
      export RUNNER_TEMP="$PWD/early-cli"
      mkdir -p "$RUNNER_TEMP/go-test-runner"
      echo 0 > "$RUNNER_TEMP/go-test-runner/cli-status"
      bash "$scripts/go-test-runner.sh" wait-cli
      touch "$RUNNER_TEMP/go-test-runner/build.log"
      echo 1 > "$RUNNER_TEMP/go-test-runner/status"
      if bash "$scripts/go-test-runner.sh" wait; then exit 1; fi
    )
    # A failed background build must never fall through to a fresh build.
    (
      export RUNNER_TEMP="$PWD/preflight-failed"
      mkdir -p "$RUNNER_TEMP/go-test-runner" .github/scripts
      cp "$scripts/go-test-runner.sh" .github/scripts/
      touch "$RUNNER_TEMP/go-test-runner/build.log"
      echo 1 > "$RUNNER_TEMP/go-test-runner/status"
      if ESER_PREFLIGHT_CLI=true bash "$scripts/preflight.sh"; then exit 1; fi
    )
    # Neither native producer may fail silently during Node setup.
    (
      mkdir native
      cd native
      export PATH="$PWD:$PATH"
      echo 1.0.0 > VERSION
      mkdir -p pkg/@eserstack/{eser,noskills}-darwin-arm64
      cat > go <<'MOCK'
#!/usr/bin/env bash
case "$1 $2" in
  "env GOOS") echo darwin ;;
  "env GOARCH") echo arm64 ;;
  build*)
    test "$FAIL_TASK" != cli || exit 1
    test "$6 $7" = "./cmd/eser ./cmd/noskills" || exit 1
    touch "$5/eser" "$5/noskills" ;;
  *) exit 1 ;;
esac
MOCK
      printf '#!/bin/sh\ntest "$FAIL_TASK" != bridge\n' > make
      chmod +x go make
      for mode in pass cli bridge; do
        export RUNNER_TEMP="$PWD/$mode"
        mkdir "$RUNNER_TEMP"
        FAIL_TASK="$mode" bash "$scripts/laroux-native.sh" start
        status=0
        bash "$scripts/laroux-native.sh" wait || status=$?
        case "$mode:$status" in
          pass:0|cli:1|bridge:1) ;;
          *) echo "Unexpected native result for $mode ($status)" >&2; exit 1 ;;
        esac
      done
    )
    printf '#!/bin/sh\nexit 0\n' > sleep
    export RUNNER_TEMP="$PWD"
    mkdir -p cmd/noskills
    printf '#!/bin/sh\ntest "$FAIL_TASK" != install && touch installed\n' > pwsh
    chmod +x pwsh
    (
      extract_step 'Verify the pin symbol' > pin.sh
      mkdir nm-bin
      cat > nm-bin/go <<'MOCK'
#!/usr/bin/env bash
test "$*" = "tool nm -sort none eser_ajan.dll" || exit 2
echo "000001 t $SYMBOL"
exit "$NM_STATUS"
MOCK
      chmod +x nm-bin/go
      export PATH="$PWD/nm-bin:$PATH" SYMBOL=eserAjanPinImage NM_STATUS=0
      bash pin.sh
      if SYMBOL=other bash pin.sh; then exit 1; fi
      if NM_STATUS=1 bash pin.sh; then exit 1; fi
    )
    extract_step 'Build and test Windows binaries' > windows.sh
    touch unpack.log
    echo 1 > unpack.status
    if UNPACK_STARTED=true bash windows.sh >/dev/null; then exit 1; fi
    echo 0 > unpack.status
    : > completed
    UNPACK_STARTED=true bash windows.sh >/dev/null
    test "$(sort completed)" = "$(printf '%s\n' bridge-build bridge-test installer installer-build server)"
    for task in server bridge-build bridge-test install installer-build installer; do
      rm -f installed
      : > completed
      if FAIL_TASK="$task" bash windows.sh >/dev/null; then exit 1; fi
      grep -Fxq bridge-build completed
      grep -Fxq bridge-test completed
      if [[ "$task" == server || "$task" == install || "$task" == installer-build ]]; then
        if grep -Fxq installer completed; then exit 1; fi
      fi
    done
  )
  export GITHUB_RUN_ATTEMPT=1 GITHUB_RUN_ID=10 GITHUB_SHA=abc123
  export GITHUB_STEP_SUMMARY="$PWD/summary" RUNNER_TEMP="$PWD" scripts
  cat > gh <<'MOCK'
#!/usr/bin/env bash
case "$*" in
  *'/runs/20/attempts/1 --jq .display_title') echo 'Integrity 10 attempt 2' ;;
  */runs/20/attempts/1/jobs?per_page=100)
    echo '{"jobs":[{"started_at":"2026-01-01T00:00:20Z","completed_at":"2026-01-01T00:00:24Z"}]}' ;;
  */runs/10/attempts/2)
    echo '{"path":".github/workflows/build.yml","status":"completed","run_started_at":"2026-01-01T00:00:01Z","updated_at":"2026-01-01T00:00:14Z","run_attempt":2}' ;;
  */runs/10/attempts/2/jobs?per_page=100)
    echo '{"jobs":[{"name":"Build","started_at":"2026-01-01T00:00:02Z","completed_at":"2026-01-01T00:00:12Z","conclusion":"success"}]}'
    exit "${JOBS_STATUS:-0}" ;;
  *) exit 1 ;;
esac
MOCK
  chmod +x gh
  bash "$scripts/pipeline-timings.sh" 20 > summary
  grep -Fq 'Elapsed **13s**' summary
  grep -Fq 'Workload **10s** · Reporting **4s**' summary
  grep -Fq 'Total runner time **14s**' summary
  if JOBS_STATUS=1 bash "$scripts/pipeline-timings.sh" 20; then exit 1; fi
  extract_step 'Freeze the Go test plan' > freeze.sh
  extract_step 'Wait for the shared snapshot' > wait.sh
  test -s freeze.sh && test -s wait.sh
  export GITHUB_RUN_ID=10 GITHUB_OUTPUT="$PWD/outputs" RUNNER_TEMP="$PWD"
  export GITHUB_API_URL=https://example.invalid GH_TOKEN=fixture
  printf '#!/bin/sh\necho "$COUNT"\n' > gh
  printf '#!/bin/sh\necho "$WEIGHTS"\nexit "$STATUS"\n' > timeout
  printf '#!/bin/sh\necho "$RESPONSE"\n' > curl
  chmod +x curl gh timeout
  GITHUB_RUN_ATTEMPT=1 WEIGHTS='{"a":[120]}' STATUS=0 bash -e freeze.sh
  grep -Fxq 'upload=true' outputs
  test "$(cat weights.json)" = '{"a":[120]}'
  : > outputs
  GITHUB_RUN_ATTEMPT=2 COUNT=1 bash -e freeze.sh
  test ! -s outputs
  test "$(cat weights.json)" = '{"a":[120]}'
  GITHUB_RUN_ATTEMPT=2 COUNT=0 STATUS=1 bash -e freeze.sh
  test "$(cat weights.json)" = '{}'
  RESPONSE='{"artifacts":[{"name":"go-plan","expired":false}]}' bash -e wait.sh
  if RESPONSE='{"artifacts":[]}' bash -e wait.sh >/dev/null; then exit 1; fi
)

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
  "Validate (go-tests-1)", "Validate (go-tests-2)", "Release Preflight", "Mux Sessions (no JS runtime)"] |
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
cp jobs.json complete.json
for shard in conventions go-tests-1 go-tests-2 typescript; do
  jq --arg name "Validate ($shard)" '.jobs |= map(select(.name != $name))' complete.json > jobs.json
  if bash "$scripts/trusted-main.sh"; then exit 1; fi
done
echo '{"jobs":[]}' > jobs.json
if bash "$scripts/trusted-main.sh"; then exit 1; fi

# A five-minute main run is over budget. The same duration is fine on
# a fresh tag, and a retry should have no budget at all.
cat > sample.json <<'JSON'
{"event":"push","created_at":"2026-01-01T00:00:00Z","run_started_at":"2026-01-01T00:00:01Z","run_attempt":1}
{"jobs":[{"name":"Validate","started_at":"2026-01-01T00:00:02Z","completed_at":"2026-01-01T00:05:00Z","conclusion":"success"}]}
JSON
summary() {
  jq -c --arg branch "${1##*/}" 'if .event then .head_branch = $branch else . end' sample.json |
    jq -rsf "$scripts/pipeline-timings.jq"
}
grep -Fq '[!WARNING]' <<< "$(summary refs/heads/main)"
sed 's/00:05:00/00:01:30/' sample.json > boundary.json
jq -c '.head_branch="main"' boundary.json | jq -rsf "$scripts/pipeline-timings.jq" > boundary.md
grep -Fq '[!WARNING]' boundary.md
release=$(summary refs/tags/v1.0.0)
grep -Fq 'under 600s' <<< "$release"
if grep -Fq '[!WARNING]' <<< "$release"; then exit 1; fi
sed 's/"run_attempt":1/"run_attempt":2/' sample.json > retry.json
mv retry.json sample.json
grep -Fq 'No budget comparison' <<< "$(summary refs/heads/main)"

# Parallel jobs can meet the wall clock budget and exceed runner time.
for count in 8 9; do
  jq -nc --argjson n "$count" '
    {event:"push",created_at:"2026-01-01T00:00:00Z",run_attempt:1},
    {jobs:[range($n) | {name:"Job \(.)",started_at:"2026-01-01T00:00:00Z",
      completed_at:"2026-01-01T00:01:20Z",conclusion:"success"}]}' > sample.json
  result=$(summary refs/heads/main)
  if [ "$count" = 8 ]; then
    if grep -Fq '[!WARNING]' <<< "$result"; then exit 1; fi
  else
    grep -Fq '[!WARNING]' <<< "$result"
  fi
done

# Simulate the compiled runner and check the preflight dependency order.
cat > go <<'MOCK'
#!/usr/bin/env bash
set -eu
if [[ "$1" == build ]]; then
  cp "$0" "$3"
  exit 0
fi
[[ "$1 $2 $3 $4 $5" == "workflows run -e preflight --group" ]]
case "$6" in
  bridge|archives) ;;
  package) [[ -f bridge.done && -f archives.done ]] ;;
  *) exit 1 ;;
esac
touch "$6.done"
[[ "$FAIL_GROUP" != "$6" ]]
MOCK
chmod +x go
for group in none bridge archives package; do
  mkdir "$group"
  (
    cd "$group"
    if FAIL_GROUP="$group" bash "$scripts/preflight.sh"; then
      [[ "$group" == none ]]
    else
      [[ "$group" != none ]]
    fi
    [[ -f bridge.done && -f archives.done ]]
    case "$group" in
      none|package) test -f package.done ;;
      *) test ! -e package.done ;;
    esac
  )
done
