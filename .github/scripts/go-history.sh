#!/usr/bin/env bash
# Fetch only numeric weights from one successful main push. No code is loaded.
set -euo pipefail
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
run=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/build.yml/runs?branch=main&event=push&status=success&per_page=1" \
  --jq '.workflow_runs[0].id')
[[ "$run" =~ ^[0-9]+$ ]]
gh run download "$run" -R "$GITHUB_REPOSITORY" --pattern 'go-times-v4-*' --dir "$scratch"
jq -ces '
  def valid: type == "object" and all(.[];
    type == "array" and length >= 1 and length <= 3 and
    all(.[]; type == "number" and . >= 1 and . <= 420000));
  select(length == 2 and all(.[];
    keys == ["cold","warm"] and (.cold | valid) and (.warm | valid) and
    ((.cold + .warm) | length > 0))) |
  select(((.[0].cold + .[0].warm) | keys) as $first |
    all((.[1].cold + .[1].warm) | keys[]; . as $key | $first | index($key) == null)) |
  (.[0] * .[1]) | select((tojson | length) < 60000)' "$scratch"/go-times-v4-*/go-times-*.json
