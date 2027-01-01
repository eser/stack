#!/usr/bin/env bash
# Distinct writers can finish in any order. Each exact miss may reuse a
# previous build from this group, then a sibling using the same toolchain.
set -euo pipefail
files=(go.mod go.sum)
case "$GROUP" in
  mux) files+=(.github/scripts/go-mux.txt) ;;
  conventions)
    files+=(pkg/@eserstack/ajan/go.mod pkg/@eserstack/ajan/go.sum .github/scripts/go-conventions.txt)
    ;;
  go-tests-1|go-tests-2)
    files+=(.github/scripts/go-{conventions,mux}.txt .github/scripts/go-plan.jq
      .github/scripts/go-test-runner.sh .github/scripts/go-tests.sh)
    ;;
  *) echo "Unknown Go cache group: $GROUP" >&2; exit 1 ;;
esac
shared="go-objects-v11-${RUNNER_OS}-${ImageOS:-local}-${RUNNER_ARCH}-$(go env GOVERSION)-"
owner="$shared$GROUP-"
digest=$(sha256sum "${files[@]}" | sha256sum | cut -d' ' -f1)
{
  echo "shared=$shared"
  echo "owner=$owner"
  echo "key=$owner$digest"
  go env -json GOCACHE GOMODCACHE | jq -er '"objects=\(.GOCACHE)","modules=\(.GOMODCACHE)"'
} >> "$GITHUB_OUTPUT"
