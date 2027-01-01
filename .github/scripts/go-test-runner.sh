#!/usr/bin/env bash
# Compile the workflow CLI while Actions sets up Node and pnpm. The two
# steps have separate shells, so publish the exit status by atomic rename.
set -euo pipefail
dir="${RUNNER_TEMP:?}/go-test-runner"
case "$1" in
  start)
    mkdir "$dir"
    nohup bash "$0" build "${2:-go}" </dev/null >"$dir/build.log" 2>&1 &
    ;;
  build)
    status=0
    if [ "$2" = typescript ]; then
      # Match the setup-go cache used by go run. Only main delegates the
      # Node-dependent WASM size check to its required preflight.
      timeout 180 go build -ldflags="-s -w" -o "$dir/eser" ./cmd/eser || status=$?
      if [ "$status" = 0 ] && [ "$GITHUB_EVENT_NAME" = push ] && [ "$GITHUB_REF" = refs/heads/main ]; then
        ESER_PREFLIGHT_CHECKS_WASM=1 "$dir/eser" workflows run -e precommit \
          --group typescript --only build-native-lib || status=$?
      fi
    elif [ "$2" = go-tests-2 ]; then
      # This shard never builds a release fixture. Warm its race objects.
      timeout 180 go build -race -ldflags="-s -w" -o "$dir/eser" ./cmd/eser || status=$?
    else
      CGO_ENABLED=0 timeout 180 go build -trimpath -ldflags="-s -w" \
        -o "$dir/" ./cmd/eser ./cmd/noskills || status=$?
    fi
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
