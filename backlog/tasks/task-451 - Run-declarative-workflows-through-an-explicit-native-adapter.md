---
id: TASK-451
title: Run declarative workflows through an explicit native adapter
status: Done
assignee: []
created_date: '2027-01-01T11:26:25Z'
updated_date: '2027-01-01T11:44:56Z'
labels:
  - migration
  - go
  - P2
milestone: m-12
dependencies: []
priority: low
ordinal: 454000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Expose Go execution for declarative runs and keep injected JS tools local.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Expose Go execution for declarative runs and keep injected JS tools local.
- [x] #2 Test parity and errors without replaying effects.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Expose runGoWorkflow over the native runner port. Validate pre-abort and handle execution errors without replay. The installed package performs a real filtered dry run and JS callbacks continue to use the local engine.
<!-- SECTION:NOTES:END -->
