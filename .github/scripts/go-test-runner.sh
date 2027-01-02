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
    if [ "$2" = typescript ] || [ "$2" = preflight ]; then
      # Match the setup-go cache used by go run. Only main delegates the
      # Node-dependent WASM size check to its required preflight.
      timeout 180 go build -ldflags="-s -w" -o "$dir/eser" ./cmd/eser || status=$?
      # Conventions needs only the CLI. Publish its result before building
      # the native and WASM fixtures needed by the TypeScript tests.
      echo "$status" > "$dir/cli-status.tmp"
      mv "$dir/cli-status.tmp" "$dir/cli-status"
      if [ "$2" = typescript ] && [ "$status" = 0 ] && [ "$GITHUB_EVENT_NAME" = push ] && [ "$GITHUB_REF" = refs/heads/main ]; then
        ESER_PREFLIGHT_CHECKS_WASM=1 "$dir/eser" workflows run -e precommit \
          --group typescript --only build-native-lib || status=$?
      fi
    else
      # Both shards reuse these packages in go test -race. Release tests
      # build their own binaries with their own version strings.
      timeout 180 go build -race -ldflags="-s -w" -o "$dir/eser" ./cmd/eser || status=$?
    fi
    echo "$status" > "$dir/status.tmp"
    mv "$dir/status.tmp" "$dir/status"
    ;;
  wait|wait-cli)
    for ((n=0; n<190; n++)); do
      if [ "$1" = wait-cli ] && [ -f "$dir/cli-status" ] && [ "$(cat "$dir/cli-status")" = 0 ]; then
        exit 0
      fi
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
  *) echo "Expected start, build, wait-cli or wait" >&2; exit 2 ;;
esac
