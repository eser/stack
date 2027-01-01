#!/usr/bin/env bash
# Run again after reporting completes to include the full reporting job.
set -euo pipefail
report=${1:?Expected the Pipeline timings run ID}
attempt=${2:-1}
[[ $report =~ ^[0-9]+$ && $attempt =~ ^[0-9]+$ ]] || exit 2
runs="repos/${GITHUB_REPOSITORY:-eser/stack}/actions/runs"
base="$runs/$report/attempts/$attempt"
title=$(gh api "$base" --jq .display_title)
[[ $title =~ ^Integrity\ ([0-9]+)\ attempt\ ([0-9]+)$ ]] || exit 2
source="$runs/${BASH_REMATCH[1]}/attempts/${BASH_REMATCH[2]}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
gh api "$source" > "$tmp/source" &
meta=$!
gh api --paginate "$source/jobs?per_page=100" > "$tmp/jobs" &
jobs=$!
gh api "$base/jobs?per_page=100" > "$tmp/report"
wait "$meta"
wait "$jobs"
jq -e --slurpfile report "$tmp/report" '
  select(.status == "completed" and .path == ".github/workflows/build.yml") |
  .report = ($report[0].jobs[0] // error("Missing reporting job"))
' "$tmp/source" > "$tmp/attempt"
jq -ersf "$(dirname "$0")/pipeline-timings.jq" "$tmp/attempt" "$tmp/jobs"
