---
id: TASK-481
title: Reconcile partial snapshots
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
ordinal: 484000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Return creates, updates and removals subject to explicit scope.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Return creates, updates and removals subject to explicit scope.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added projection.reconcile with duplicate detection and explicit removal policy. Tested missing rows outside a sync window.
<!-- SECTION:FINAL_SUMMARY:END -->
