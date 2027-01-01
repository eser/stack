---
id: TASK-446
title: Share workspace and package metadata with Go
status: Done
assignee: []
created_date: '2027-01-01T11:26:24Z'
updated_date: '2027-01-01T11:44:55Z'
labels:
  - migration
  - go
  - P1
milestone: m-12
dependencies: []
priority: medium
ordinal: 449000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Use codebasefx for compatible discovery and metadata work.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Use codebasefx for compatible discovery and metadata work.
- [x] #2 Check ordering and compatibility with JS workspace extensions.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Expose discoverWorkspaceMetadata for sorted raw codebasefx package metadata. A packed workspace fixture checks order, private members and arbitrary manifest fields alongside discoverPackages with JS filtering.
<!-- SECTION:NOTES:END -->
