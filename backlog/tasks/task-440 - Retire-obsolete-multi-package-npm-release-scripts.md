---
id: TASK-440
title: Retire obsolete multi-package npm release scripts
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
ordinal: 443000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove the old publisher and bootstrap commands and unused launcher probes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Remove the old publisher and bootstrap commands and unused launcher probes.
- [x] #2 Keep single-package publication and cover unique executable and plugin checks in current preflight.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Retired the 5.x publisher, bootstrap, launcher and plugin probes and stale FFI template. The installed single-package consumer checks the executable bit, noskills forwarding and both offline and peer-enabled consumers. Laroux smoke runs against the packaged CLI.
<!-- SECTION:NOTES:END -->
