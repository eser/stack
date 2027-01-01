---
id: TASK-443
title: Reduce offline CLI startup imports
status: Done
assignee: []
created_date: '2027-01-01T11:26:23Z'
updated_date: '2027-01-01T11:44:54Z'
labels:
  - migration
  - go
  - P0
milestone: m-12
dependencies: []
priority: high
ordinal: 446000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Avoid eagerly loading unnecessary native modules for offline skills.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Avoid eagerly loading unnecessary native modules for offline skills.
- [x] #2 Compare module count and bytes with f84fb491 and verify offline userland do notation and matching.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Use the logging output sink with task and results subpaths. Offline skills list now loads 77 JS modules and 305441 bytes, with zero ajan modules. Installed consumers compile and execute generator-based Result composition and exercise failure short circuiting.
<!-- SECTION:NOTES:END -->
