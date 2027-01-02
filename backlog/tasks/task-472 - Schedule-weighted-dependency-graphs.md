---
id: TASK-472
title: Schedule weighted dependency graphs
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
ordinal: 475000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Check cycles and four dependency types with lag, slack and critical path in Go and JavaScript.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Check cycles and four dependency types with lag, slack and critical path in Go and JavaScript.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added graphfx.Schedule and eser/core/graphs with FS, SS, FF, SF, lag, earliest and latest timing, slack and critical flags. Covered cycles and edge weights.
<!-- SECTION:FINAL_SUMMARY:END -->
