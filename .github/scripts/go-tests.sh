#!/usr/bin/env bash
# Both runners derive the same partition from this checkout and one timing snapshot.
set -euo pipefail
case "$1" in 1|2) ;; *) echo "Expected shard 1 or 2" >&2; exit 2 ;; esac
scripts=$(cd "$(dirname "$0")" && pwd)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
# The same CI matrix runs go vet ./... for each module. Keep vet on
# for standalone and recovery runs. Omit DWARF only in CI test binaries.
test_flags=(-race -count=1)
if [ "${ESER_GO_RUNNER_LAYOUT:-}" = shared ]; then
  test_flags+=(-vet=off -ldflags=-w)
fi
modules=(.)
if [ "${ESER_GO_CONVENTIONS_BRIDGE:-}" != pkg/@eserstack/ajan ]; then
  modules+=(pkg/@eserstack/ajan)
fi
for dir in "${modules[@]}"; do
  (cd "$dir" && go list -find -race -f "$dir {{.ImportPath}}" ./...) >> "$scratch/packages"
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
  if ! (cd "$dir" && go test "${test_flags[@]}" -debug-actiongraph="$scratch/build.json" -json "${packages[@]}") > "$scratch/events"; then
    jq -jr 'select(.Action == "output" or .Action == "build-output") | .Output' "$scratch/events" >&2
    exit 1
  fi
  jq -nc --slurpfile graph "$scratch/build.json" -f "$scripts/go-cost.jq" \
    "$scratch/events" >> "$scratch/times"
done
jq -se 'add' "$scratch/times" > "$scratch/costs"
jq -r 'to_entries | sort_by(-(.value.build + .value.test))[:6][] |
  "\(.key): build \(.value.build) ms, test \(.value.test) ms"' "$scratch/costs"
jq 'map_values(.build + .test)' "$scratch/costs" > "$output"
jq -e --argjson id "$1" --slurpfile times "$output" \
  '(.[$id-1].packages | map(.pkg) | sort) == ($times[0] | keys)' "$scratch/plan" > /dev/null

# Retain up to three real observations per package and cache profile.
if [ -n "${GO_CACHE_HIT:-}" ]; then
  # A full rerun can replace every artifact. Recover the cold samples
  # from this run's cache only after planning, even if shards changed.
  history="${RUNNER_TEMP:-$scratch}/go-cold-times"
  previous="$history/${GITHUB_RUN_ID:-local}-$1.json"
  cold=null
  if [ "$GO_CACHE_HIT" = true ] && [ -s "$previous" ]; then
    # The warm assignment can differ. Keep the entire cold partition,
    # including packages now measured on the other runner.
    cold=$(jq -ce '.cold' "$previous")
  fi
  jq --argjson cold "$cold" --argjson recent "$recent" --arg hit "$GO_CACHE_HIT" '
    . as $measured |
    def samples($mode; $update):
      reduce ($measured | keys[]) as $pkg ({};
        (($recent[$mode][$pkg] // []) +
          (if $update then [$measured[$pkg]] else [] end))[-3:] as $window |
        if ($window|length) > 0 then .[$pkg] = $window else . end);
    {cold:($cold // samples("cold"; $hit != "true")),warm:samples("warm"; $hit == "true")}' \
    "$output" > "$scratch/profiles"
  mv "$scratch/profiles" "$output"
  if [ "$GO_CACHE_HIT" = false ]; then
    mkdir -p "$history"
    cp "$output" "$previous"
  fi
fi
