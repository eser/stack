---
id: TASK-473
title: Level resource usage in schedules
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
ordinal: 476000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Serialize work for each resource without delaying independent resources unnecessarily.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Serialize work for each resource without delaying independent resources unnecessarily.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Computed leveledStart independently from criticality using deterministic FIFO scheduling per resource. Verified independent work and shared resources.
<!-- SECTION:FINAL_SUMMARY:END -->
