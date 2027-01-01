#!/usr/bin/env bash
# Fetch only numeric weights from one successful main push. No code is loaded.
set -euo pipefail
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
run=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/build.yml/runs?branch=main&event=push&status=success&per_page=1" \
  --jq '.workflow_runs[0].id')
[[ "$run" =~ ^[0-9]+$ ]]
gh run download "$run" -R "$GITHUB_REPOSITORY" --pattern 'go-times-v2-*' --dir "$scratch"
jq -ces 'select(length == 2 and all(.[]; type == "object" and length > 0 and
  all(.[]; type == "number" and . >= 1 and . <= 420000))) |
  add | select((tojson | length) < 60000)' "$scratch"/go-times-v2-*/go-times-*.json
