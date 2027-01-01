#!/usr/bin/env bash
# With no arguments run both phases locally. CI starts the native builds early.
set -euo pipefail
case "${1:-all}" in
  all|candidate)
    native=build
    if [ "${1:-all}" = candidate ]; then native=wait; fi
    # On a cold macOS runner, fetch registry dependencies while emitting
    # libraries. The real app still installs the packed candidate from scratch.
    prefetch=""
    if [ "${CHECK_MACOS_FFI:-}" = true ] && [ -n "${RUNNER_TEMP:-}" ] && [ ! -f "$RUNNER_TEMP/consumers.tar" ]; then
      (
        scratch=$(mktemp -d)
        trap 'rm -rf "$scratch"' EXIT
        # Include optional peers from the libraries, without installing eser
        # or any workspace references. The packed manifest stays authoritative.
        jq -s '
          .[0].packageManager as $manager | .[1] as $app |
          ([.[2:][] | select(.exports != null) |
            (.dependencies + .peerDependencies) // {} |
            with_entries(select(.value | startswith("workspace:") | not))] | add) as $peers |
          {name:"laroux-prefetch", private:true, packageManager:$manager,
           dependencies:(($app.dependencies + $peers) | del(.eser)),
           devDependencies:$app.devDependencies}
        ' package.json .eser/recipes/laroux-app/package.json pkg/@eserstack/*/package.json > "$scratch/package.json"
        cd "$scratch"
        pnpm install --ignore-scripts --prefer-offline \
          --store-dir "$RUNNER_TEMP/consumers/store" --cache-dir "$RUNNER_TEMP/consumers/metadata"
      ) &
      prefetch=$!
    fi
    # Only the ajan package shares its output directory with make.
    (
      bash .github/scripts/laroux-native.sh "$native"
      pnpm --filter @eserstack/ajan build
    ) &
    bridge=$!
    status=0
    if [ "${CHECK_MACOS_FFI:-}" = true ]; then
      node etc/scripts/build-laroux-libraries.ts pkg/@eserstack/*/package.json || status=1
    else
      pnpm -r --no-sort --workspace-concurrency=4 --filter '!@eserstack/ajan' build || status=1
    fi
    wait "$bridge" || status=1
    if [ "$status" -eq 0 ]; then node etc/scripts/eser-candidate.ts --staged-host || status=1; fi
    if [ -n "$prefetch" ]; then
      wait "$prefetch" || echo "::warning::Prefetch failed, retrying during the fresh install"
    fi
    if [ "$status" -ne 0 ]; then exit 1; fi
    ;;
  verify) ;;
  *) exit 2 ;;
esac
if [ "${1:-all}" != candidate ]; then
  host=$(node -p 'process.platform + "-" + process.arch')
  sh etc/scripts/check-eser-peers.sh "$PWD/pkg/@eserstack/eser-$host/eser"
fi
