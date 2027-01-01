---
id: TASK-452
title: Verify skill behavior across Go and JS
status: Done
assignee: []
created_date: '2027-01-01T11:26:26Z'
updated_date: '2027-01-01T11:44:56Z'
labels:
  - migration
  - go
  - P2
milestone: m-12
dependencies: []
priority: low
ordinal: 455000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Use common fixtures for skill selection, rendering and install decisions.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Use common fixtures for skill selection, rendering and install decisions.
- [x] #2 Retain offline reading, extension ports and safe writes.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Compare the installed JS and Go CLIs in separate directories for identical skill ordering and status, human and agent output, dry-run, install, repeated install and file contents. Offline and interactive checks pass.
<!-- SECTION:NOTES:END -->
