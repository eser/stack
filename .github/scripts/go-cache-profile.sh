#!/usr/bin/env bash
# Both shards must see the same pair, even if only one restored its cache.
# A partial retry reuses the original flags, just like the shared weights.
set -euo pipefail
api="repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID/artifacts?per_page=100"
states() {
  gh api "$api" | jq -c '[.artifacts[] | select(.expired == false) | .name |
    capture("^go-cache-go-tests-(?<id>[12])-(?<mode>cold|warm)$")] | sort_by(.id)'
}
case "$1" in
  publish)
    if [[ "$GITHUB_RUN_ATTEMPT" != 1 ]]; then
      existing=$(states)
      if jq -e --arg id "$2" 'any(.[]; .id == $id)' <<< "$existing" >/dev/null; then
        exit 0
      fi
    fi
    echo "$GO_CACHE_HIT" > "$RUNNER_TEMP/go-cache-state.txt"
    echo "publish=true" >> "$GITHUB_OUTPUT"
    ;;
  select)
    for attempt in {1..30}; do
      pair=$(states)
      if jq -e 'map(.id) == ["1","2"]' <<< "$pair" >/dev/null; then
        jq -r 'if all(.[]; .mode == "warm") then "warm" else "cold" end' <<< "$pair"
        exit 0
      fi
      sleep 1
    done
    echo "Expected exactly one cache state for each Go shard" >&2
    exit 1
    ;;
  *) exit 2 ;;
esac
