---
id: TASK-441
title: Consolidate launcher and directive analysis implementations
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
ordinal: 444000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Share launcher behavior and directive analysis without a layer inversion.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Share launcher behavior and directive analysis without a layer inversion.
- [x] #2 Retain public paths and signal semantics and verify equivalent output.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Use one launcher source via a repository symlink and one public standards implementation for directive analysis. The two prior paths re-export every name. Signal tests, directive suites, staged graph and consumer preflight pass. Source checkouts must support symlinks.
<!-- SECTION:NOTES:END -->
