---
id: TASK-465
title: Make process cancellation policy configurable
status: Done
assignee: []
created_date: '2027-01-02T13:04:38Z'
updated_date: '2027-01-02T13:21:49Z'
labels:
  - infrastructure
  - processfx
  - P1
milestone: m-13
dependencies: []
priority: medium
ordinal: 468000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Extend process group cancellation with explicit handling for already-exited children.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Preserve custom wait delays, caller environment, inherited handles and bounded output.
- [x] #2 Exercise group exit, races with cancellation and platform-specific fallback behavior.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added processfx.HardenWithPolicy. Unix callers can treat a missing process group as already done. The default preserves the direct child fallback and existing wait delays. Cross-compiled for Windows.
<!-- SECTION:FINAL_SUMMARY:END -->
