#!/usr/bin/env bash
# Compile the host CLIs alongside the bridge. Only sign after both succeed.
set -euo pipefail
host=$(node -p 'process.platform + "-" + process.arch')
version=$(cat VERSION)
build_cli() {
  go build -ldflags "-X main.version=$version" -o "pkg/@eserstack/$1-$host/$1" "./cmd/$1"
}
(
  build_cli eser
  build_cli noskills
) &
cli=$!
status=0
make -j2 ajan-lib ajan-wasm && pnpm -r build || status=1
wait "$cli" || status=1
if [ "$status" -ne 0 ]; then exit 1; fi
node etc/scripts/eser-candidate.ts --staged-host
sh etc/scripts/check-eser-peers.sh "$PWD/pkg/@eserstack/eser-$host/eser"
