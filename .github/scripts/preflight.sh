#!/usr/bin/env bash
# Keep the manifest as the single list of preflight checks. Build the workflow
# runner once and wait for both producers before signing the local candidate.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
if [ "${ESER_PREFLIGHT_CLI:-}" = true ]; then
  bash .github/scripts/go-test-runner.sh wait
  cp "$RUNNER_TEMP/go-test-runner/eser" "$tmp/eser"
else
  go build -o "$tmp/eser" ./cmd/eser
fi
# Reuse this exact checkout's binary for every distribution check.
export ESER_PREFLIGHT_BIN="$tmp/eser"
run_group() {
  "$tmp/eser" workflows run -e preflight --group "$1"
}
run_group bridge &
bridge=$!
run_group archives &
archives=$!
status=0
wait "$bridge" || status=1
wait "$archives" || status=1
if [ "$status" -ne 0 ]; then exit "$status"; fi
run_group package
