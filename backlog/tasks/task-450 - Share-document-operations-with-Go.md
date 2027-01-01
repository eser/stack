---
id: TASK-450
title: Share document operations with Go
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
ordinal: 453000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Use Go for compatible YAML and TOML operations.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Use Go for compatible YAML and TOML operations.
- [x] #2 Keep streaming behavior and verify portable fallback semantics.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Opt in to portable scalar YAML and TOML maps through configParseFile. Rich values, ambiguous documents and streams keep host semantics. Go subset, bridge compatibility, JS config and format suites pass.
<!-- SECTION:NOTES:END -->
