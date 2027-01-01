#!/usr/bin/env bash
# Start before Node setup. Only the native producers write these paths.
set -euo pipefail
build() {
  local host version cli status=0 unpack=""
  host="$(go env GOOS)-$(go env GOARCH)"
  host=${host/-amd64/-x64}
  version=$(cat VERSION)
  # Expand registry files during Node setup, before the library emits.
  if [ "${CHECK_MACOS_FFI:-}" = true ] && [ -n "${RUNNER_TEMP:-}" ] && [ -f "$RUNNER_TEMP/consumers.tar" ]; then
    mkdir -p "$RUNNER_TEMP/consumers"
    COPYFILE_DISABLE=1 tar -xf "$RUNNER_TEMP/consumers.tar" -C "$RUNNER_TEMP/consumers" &
    unpack=$!
  fi
  (
    # Compile shared dependencies once and let Go schedule both links.
    out=$(mktemp -d)
    trap 'rm -rf "$out"' EXIT
    go build -ldflags "-X main.version=$version" -o "$out/" ./cmd/eser ./cmd/noskills
    for name in eser noskills; do
      mv "$out/$name" "pkg/@eserstack/$name-$host/$name"
    done
  ) &
  cli=$!
  local target=ajan-lib
  if [ "${CHECK_MACOS_FFI:-}" = true ]; then target=ajan-lib-check; fi
  make -j2 "$target" ajan-wasm || status=1
  wait "$cli" || status=1
  if [ -n "$unpack" ]; then wait "$unpack" || status=1; fi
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
