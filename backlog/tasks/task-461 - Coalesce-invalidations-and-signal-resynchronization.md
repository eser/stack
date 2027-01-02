---
id: TASK-461
title: Coalesce invalidations and signal resynchronization
status: Done
assignee: []
created_date: '2027-01-02T13:04:37Z'
updated_date: '2027-01-02T13:21:48Z'
labels:
  - infrastructure
  - eventfx
  - P1
milestone: m-13
dependencies: []
priority: medium
ordinal: 464000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Build a bounded public change hub for invalidations with explicit relay and clock ports.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Separate local publishing from remote delivery and offer subscription limits, revisions and resync signals.
- [x] #2 Test burst coalescing, slow subscribers, closure and relay loops under -race. Preserve lossless event APIs.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added eventfx.Hub with bounded subscribers, revisions, overflow resync and separate local publish and relay delivery paths. Concurrent burst and close tests passed.
<!-- SECTION:FINAL_SUMMARY:END -->
