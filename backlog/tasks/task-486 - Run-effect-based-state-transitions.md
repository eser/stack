---
id: TASK-486
title: Run effect based state transitions
status: Done
assignee: []
created_date: '2027-01-02T14:35:26Z'
updated_date: '2027-01-02T14:46:49Z'
labels:
  - infrastructure
  - P2
milestone: m-14
dependencies: []
priority: low
ordinal: 489000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Expose pure steps with separate wall and monotonic time plus explicit effect execution.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Expose pure steps with separate wall and monotonic time plus explicit effect execution.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added functions.reactor and runEffects with caller-owned state, injected clocks and ordered cancellable effects. Verified clock reads and cancellation.
<!-- SECTION:FINAL_SUMMARY:END -->
