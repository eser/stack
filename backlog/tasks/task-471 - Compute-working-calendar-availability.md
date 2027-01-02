---
id: TASK-471
title: Compute working calendar availability
status: Done
assignee: []
created_date: '2027-01-02T14:35:21Z'
updated_date: '2027-01-02T14:46:47Z'
labels:
  - infrastructure
  - P0
milestone: m-14
dependencies: []
priority: high
ordinal: 474000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Count local dates with split shifts, closures and partial exclusions in Go and offline JavaScript.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Count local dates with split shifts, closures and partial exclusions in Go and offline JavaScript.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added workerfx.WorkingTime and calendar.workingTime with civil dates, seven local shift lists and unioned exclusions. Verified partial overlap and malformed dates.
<!-- SECTION:FINAL_SUMMARY:END -->
