#!/usr/bin/env bash
# With no arguments run both phases locally. CI starts the native builds early.
set -euo pipefail
case "${1:-all}" in
  all|candidate)
    native=build
    if [ "${1:-all}" = candidate ]; then native=wait; fi
    # Only the ajan package shares its output directory with make.
    (
      bash .github/scripts/laroux-native.sh "$native"
      pnpm --filter @eserstack/ajan build
    ) &
    bridge=$!
    status=0
    unpack=""
    # Unpack the pnpm store in parallel with compilation. Consumers
    # always install into new temporary projects after both finish.
    if [ "$native" = wait ] && [ "${CHECK_MACOS_FFI:-}" = true ] && [ -f "$RUNNER_TEMP/consumers.tar" ]; then
      mkdir -p "$RUNNER_TEMP/consumers"
      COPYFILE_DISABLE=1 tar -xf "$RUNNER_TEMP/consumers.tar" -C "$RUNNER_TEMP/consumers" &
      unpack=$!
    fi
    if [ "${CHECK_MACOS_FFI:-}" = true ]; then
      node etc/scripts/build-laroux-libraries.ts pkg/@eserstack/*/package.json || status=1
    else
      pnpm -r --no-sort --workspace-concurrency=4 --filter '!@eserstack/ajan' build || status=1
    fi
    wait "$bridge" || status=1
    if [ -n "$unpack" ]; then wait "$unpack" || status=1; fi
    if [ "$status" -ne 0 ]; then exit 1; fi
    node etc/scripts/eser-candidate.ts --staged-host
    ;;
  verify) ;;
  *) exit 2 ;;
esac
if [ "${1:-all}" != candidate ]; then
  host=$(node -p 'process.platform + "-" + process.arch')
  sh etc/scripts/check-eser-peers.sh "$PWD/pkg/@eserstack/eser-$host/eser"
fi
