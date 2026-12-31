---
id: TASK-437
title: Profile and optimize Go race tests
status: Done
assignee: []
created_date: '2026-12-31T06:37:01Z'
updated_date: '2026-12-31T06:53:42Z'
labels:
  - ci
  - performance
  - P1
milestone: m-11
dependencies:
  - TASK-432
priority: medium
ordinal: 440000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Measure both Go modules and address the slowest packages first.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Record build and test durations with Go JSON output. Compare balanced shards and runner time.
- [x] #2 Preserve race detection and all tests. Document measured gains and flakiness.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Local macOS arm64 measurements with go test -race -count=1 -json -p 4 took 60s for the root and 23s for the bridge. With GORACE=atexit_sleep_ms=0 they took 43s and 24s. Two balanced root shards at -p 2 took 43.11s and 46.48s concurrently (89.59 combined), so keep one runner. The fixed stream fixture reduced the bridge to 4.84s including build and retained 276 passing tests. A separate warm build and startup probe with -p 2 and no selected tests measured 12.904s and 0.940s. Single samples include cache effects. No intermittent test failures in the completed comparisons. The initial schema mismatch was fixed and a disk-full run was discarded. pnpm ok and pnpm preflight passed.
<!-- SECTION:NOTES:END -->
