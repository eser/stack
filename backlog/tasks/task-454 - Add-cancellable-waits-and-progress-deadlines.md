---
id: TASK-454
title: Add cancellable waits and progress deadlines
status: Done
assignee: []
created_date: '2027-01-02T13:04:34Z'
updated_date: '2027-01-02T13:21:47Z'
labels:
  - infrastructure
  - clockfx
  - P0
milestone: m-13
dependencies: []
priority: high
ordinal: 457000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Provide public context-aware waits and idle deadlines in pkg/ajan/clockfx without changing the existing Clock interface.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Expose progress, idle cause, parent cancellation and cleanup with an injectable timer.
- [x] #2 Test deadline renewal, stale timer callbacks, zero waits, concurrent cancellation and cleanup under -race.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added clockfx.Sleep and WithProgressDeadline. External tests cover cancellation, idle cause, cleanup and stale callbacks under the race detector.
<!-- SECTION:FINAL_SUMMARY:END -->
