#!/usr/bin/env bash
# Both runners derive the same partition from this checkout and one timing snapshot.
set -euo pipefail
case "$1" in 1|2) ;; *) echo "Expected shard 1 or 2" >&2; exit 2 ;; esac
scripts=$(cd "$(dirname "$0")" && pwd)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
modules=(. pkg/@eserstack/ajan)
for dir in "${modules[@]}"; do
  (cd "$dir" && go list -race -f "$dir {{.ImportPath}}" ./...) >> "$scratch/packages"
done
recent=${GO_TEST_TIMES:-'{}'}
jq -Rn --slurpfile seed "$scripts/go-times.json" --argjson recent "$recent" \
  -f "$scripts/go-plan.jq" "$scratch/packages" > "$scratch/plan"
jq -r 'to_entries[] | "Shard \(.key + 1): \(.value.packages | length) packages, \(.value.ms) ms estimated package time"' "$scratch/plan"
output="${RUNNER_TEMP:-$scratch}/go-times-$1.json"
for dir in "${modules[@]}"; do
  jq -r --arg dir "$dir" --argjson id "$1" '.[$id-1].packages[] | select(.dir == $dir) | .pkg' \
    "$scratch/plan" > "$scratch/selected"
  packages=()
  while IFS= read -r pkg; do packages+=("$pkg"); done < "$scratch/selected"
  if [ "${#packages[@]}" = 0 ]; then continue; fi
  # Preserve the test exit status even if the JSON stream ends abruptly.
  if ! (cd "$dir" && go test -race -count=1 -json "${packages[@]}") > "$scratch/events"; then
    jq -jr 'select(.Action == "output" or .Action == "build-output") | .Output' "$scratch/events" >&2
    exit 1
  fi
  jq -c 'select(.Test == null and (.Action == "pass" or .Action == "skip")) |
    {(.Package): (((.Elapsed // 0) * 1000 | round) | if . < 1 then 1 else . end)}' \
    "$scratch/events" >> "$scratch/times"
done
jq -se 'add' "$scratch/times" > "$output"
jq -e --argjson id "$1" --slurpfile times "$output" \
  '(.[$id-1].packages | map(.pkg) | sort) == ($times[0] | keys)' "$scratch/plan" > /dev/null
