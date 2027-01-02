---
id: TASK-474
title: Plan bounded multipart transfers
status: Done
assignee: []
created_date: '2027-01-02T14:35:22Z'
updated_date: '2027-01-02T14:46:47Z'
labels:
  - infrastructure
  - P0
milestone: m-14
dependencies: []
priority: high
ordinal: 477000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Validate part sizes, offsets and checkpoint ranges with explicit limits.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Validate part sizes, offsets and checkpoint ranges with explicit limits.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added streamfx.PlanParts and streams.multipart.planParts with one-based numbering, exclusive ends and a 10000 part limit. Checked short final parts and bounds.
<!-- SECTION:FINAL_SUMMARY:END -->
