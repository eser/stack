---
id: TASK-449
title: Isolate AI provider SDK dependencies
status: Done
assignee: []
created_date: '2027-01-01T11:26:25Z'
updated_date: '2027-01-01T11:44:55Z'
labels:
  - migration
  - go
  - P2
milestone: m-12
dependencies: []
priority: low
ordinal: 452000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Prefer Go providers and avoid importing SDKs for unrelated providers.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Prefer Go providers and avoid importing SDKs for unrelated providers.
- [x] #2 Verify provider selection and native-free fallback without new dependencies.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Resolve Go providers before invoking fallback factory loaders. Keep public adapter exports and SDK imports inside model creation. Factory selection tests and a consumer without SDK peers verify isolation. No npm dependencies added.
<!-- SECTION:NOTES:END -->
