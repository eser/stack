#!/usr/bin/env bash
set -euo pipefail
archive="${RUNNER_TEMP:?}/workspace-store.tar"
store="$RUNNER_TEMP/workspace-store"
mkdir -p "$store"
if [[ -s "$archive" ]]; then
  COPYFILE_DISABLE=1 tar -xf "$archive" -C "$store"
fi
install=(install --frozen-lockfile --store-dir "$store")
if [[ "${RESTORED:-}" != true ]] || ! pnpm "${install[@]}" --offline --frozen-store; then
  pnpm "${install[@]}" --prefer-offline
fi
if [[ "${SAVE:-}" == true ]]; then
  COPYFILE_DISABLE=1 tar -cf "$archive" -C "$store" .
fi
