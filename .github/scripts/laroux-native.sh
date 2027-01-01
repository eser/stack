#!/usr/bin/env bash
# Start before Node setup. Only the native producers write these paths.
set -euo pipefail
build() {
  local host version cli status=0
  host="$(go env GOOS)-$(go env GOARCH)"
  host=${host/-amd64/-x64}
  version=$(cat VERSION)
  (
    for name in eser noskills; do
      go build -ldflags "-X main.version=$version" -o "pkg/@eserstack/$name-$host/$name" "./cmd/$name" || exit 1
    done
  ) &
  cli=$!
  local target=ajan-lib
  if [ "${CHECK_MACOS_FFI:-}" = true ]; then target=ajan-lib-check; fi
  make -j2 "$target" ajan-wasm || status=1
  wait "$cli" || status=1
  return "$status"
}
case "${1:-build}" in
  build) build ;;
  start)
    dir="${RUNNER_TEMP:?}/laroux-native"
    mkdir "$dir"
    nohup bash "$0" worker </dev/null >"$dir/build.log" 2>&1 &
    ;;
  worker)
    dir="${RUNNER_TEMP:?}/laroux-native"
    result=0
    bash "$0" build || result=$?
    echo "$result" > "$dir/status.tmp"
    mv "$dir/status.tmp" "$dir/status"
    ;;
  wait)
    dir="${RUNNER_TEMP:?}/laroux-native"
    for ((i=0; i<300; i++)); do
      if [ -f "$dir/status" ]; then
        cat "$dir/build.log"
        exit "$(cat "$dir/status")"
      fi
      sleep 1
    done
    cat "$dir/build.log" >&2
    echo "Native build timed out" >&2
    exit 1
    ;;
  *) exit 2 ;;
esac
