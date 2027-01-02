---
id: TASK-457
title: Bind calendar schedules to function triggers
status: Done
assignee: []
created_date: '2027-01-02T13:04:35Z'
updated_date: '2027-01-02T13:21:47Z'
labels:
  - infrastructure
  - functionsfx
  - P0
milestone: m-13
dependencies:
  - TASK-456
priority: high
ordinal: 460000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Add an explicit calendar trigger using workerfx schedules alongside interval workers.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Keep existing interval triggers and dependency injection intact.
- [x] #2 Verify cancellation, scheduled timestamps and missed ticks without wall-clock sleeps.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added crontrigger.CalendarTrigger with injectable time and sleep. Deterministic tests exercise missed runs, cancellation and event timestamps.
<!-- SECTION:FINAL_SUMMARY:END -->
