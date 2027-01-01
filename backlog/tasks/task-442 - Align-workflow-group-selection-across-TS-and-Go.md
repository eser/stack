---
id: TASK-442
title: Align workflow group selection across TS and Go
status: Done
assignee: []
created_date: '2027-01-01T11:26:22Z'
updated_date: '2027-01-01T11:44:54Z'
labels:
  - migration
  - go
  - P0
milestone: m-12
dependencies: []
priority: high
ordinal: 445000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Support group and only intersections in TS, Go workflow tools and the native request.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Support group and only intersections in TS, Go workflow tools and the native request.
- [x] #2 Test missing filters, ordered selection, directive isolation and userland callbacks.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Intersect group with tool or display name across workflows and propagate the nested targetGroup through the native request. Tested ordered selection, missing intersection, callback option isolation, direct requests and manifest dry runs.
<!-- SECTION:NOTES:END -->
