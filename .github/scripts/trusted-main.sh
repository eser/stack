#!/usr/bin/env bash
# Reuse only completed push checks from this repository and this workflow.
# An API error, partial rerun or pending main build falls back to local checks.
set -euo pipefail
api="repos/$GITHUB_REPOSITORY/actions"
runs=$(gh api "$api/workflows/build.yml/runs?branch=main&event=push&head_sha=$GITHUB_SHA&per_page=1")
run=$(jq -er --arg repo "$GITHUB_REPOSITORY" --arg sha "$GITHUB_SHA" '
  .workflow_runs[0] |
  select(.event == "push" and .head_branch == "main" and .head_sha == $sha and
         .path == ".github/workflows/build.yml" and .head_repository.full_name == $repo and
         .repository.full_name == $repo and .status == "completed" and .conclusion == "success") |
  select((.id | type) == "number" and (.run_attempt | type) == "number") |
  "\(.id)/attempts/\(.run_attempt)"' <<< "$runs")
jobs=$(gh api "$api/runs/$run/jobs?per_page=100")
jq -e --arg sha "$GITHUB_SHA" '
  .jobs as $jobs |
  ["Validate (conventions)", "Validate (typescript-1)", "Validate (typescript-2)", "Validate (go-lint)", "Validate (go-tests-1)", "Validate (go-tests-2)",
   "Mux Sessions (no JS runtime)", "Release Preflight"] |
  all(.[]; . as $name | any($jobs[];
    .name == $name and .head_sha == $sha and .status == "completed" and .conclusion == "success"))
' <<< "$jobs" > /dev/null
echo "$run"
