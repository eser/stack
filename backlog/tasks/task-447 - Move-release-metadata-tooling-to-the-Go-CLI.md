---
id: TASK-447
title: Move release metadata tooling to the Go CLI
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
ordinal: 450000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Give release tooling Go ownership of notes and packaging metadata.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Give release tooling Go ownership of notes and packaging metadata.
- [x] #2 Preserve tested artifact checks and actual Node consumer and build steps.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Go dist inventory owns package mappings and dist release-notes shares ReleaseBody with GitHub sync. A parallel read-only job renders tagged data and passes a pinned artifact ID to the write job. Verified actionlint, byte equality for v6.0.1, long Unicode notes, package graph and consumers. No remote release triggered.
<!-- SECTION:NOTES:END -->
