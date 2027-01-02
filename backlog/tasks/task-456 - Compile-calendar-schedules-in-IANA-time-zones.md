---
id: TASK-456
title: Compile calendar schedules in IANA time zones
status: Done
assignee: []
created_date: '2027-01-02T13:04:35Z'
updated_date: '2027-01-02T13:21:47Z'
labels:
  - infrastructure
  - workerfx
  - P0
milestone: m-13
dependencies: []
priority: high
ordinal: 459000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Add a public five-field calendar schedule with minimum interval checks and deterministic next occurrence.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Cover lists, ranges, steps, named fields, Sunday aliases, day matching and impossible dates.
- [x] #2 Test skipped and repeated wall times and schedule bounds with deterministic clocks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added workerfx.CompileSchedule, Next and Following. Covered DST gaps and repeats, minimum delays, named fields, impossible dates and fractional-hour offsets.
<!-- SECTION:FINAL_SUMMARY:END -->
