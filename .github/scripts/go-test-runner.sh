#!/usr/bin/env bash
# Compile the workflow CLI while Actions sets up Node and pnpm. The two
# steps have separate shells, so publish the exit status by atomic rename.
set -euo pipefail
dir="${RUNNER_TEMP:?}/go-test-runner"
case "$1" in
  start)
    mkdir "$dir"
    nohup bash "$0" build </dev/null >"$dir/build.log" 2>&1 &
    ;;
  build)
    status=0
    CGO_ENABLED=0 timeout 180 go build -trimpath -ldflags="-s -w" \
      -o "$dir/eser" ./cmd/eser || status=$?
    echo "$status" > "$dir/status.tmp"
    mv "$dir/status.tmp" "$dir/status"
    ;;
  wait)
    for ((n=0; n<190; n++)); do
      if [ -f "$dir/status" ]; then
        cat "$dir/build.log"
        exit "$(cat "$dir/status")"
      fi
      sleep 1
    done
    cat "$dir/build.log" >&2
    echo "Timed out waiting for the Go test runner build" >&2
    exit 1
    ;;
  *) echo "Expected start, build or wait" >&2; exit 2 ;;
esac
