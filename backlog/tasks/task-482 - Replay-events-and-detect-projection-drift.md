---
id: TASK-482
title: Replay events and detect projection drift
status: Done
assignee: []
created_date: '2027-01-02T14:35:24Z'
updated_date: '2027-01-02T14:46:48Z'
labels:
  - infrastructure
  - P1
milestone: m-14
dependencies: []
priority: medium
ordinal: 485000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Detect inconsistent history and compare records while respecting erased fields.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Detect inconsistent history and compare records while respecting erased fields.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added projection.replay and drift with anomalies and erased top-level fields. Tested mismatched values and scope exclusions.
<!-- SECTION:FINAL_SUMMARY:END -->
