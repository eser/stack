#!/bin/sh
# A standalone manifest invocation has no prebuilt workflow runner.
set -eu
if [ -n "${ESER_PREFLIGHT_BIN:-}" ]; then
  exec "$ESER_PREFLIGHT_BIN" codebase dist "$@"
fi
exec go run ./cmd/eser codebase dist "$@"
