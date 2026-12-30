---
id: TASK-431
title: Verify the packaged skills experience and document the commands
status: Done
assignee: []
created_date: '2026-12-30T19:13:02Z'
updated_date: '2026-12-30T19:46:49Z'
labels:
  - skills
  - eser
milestone: m-10
dependencies:
  - TASK-428
  - TASK-430
documentation:
  - docs/adr/0013-skills-for-people-and-agents.md
ordinal: 434000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Run the complete list, read and install flow in a fresh project against the candidate and standalone binary. Publish usage examples when available.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Compare selected agent content with installed files and verify human examples, offline use, optional dependency closure and stable JSON.
- [x] #2 README links, CLI help and API examples agree. Report snapshot size and prove no second npm write or external installer is needed.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Documented the commands and snapshot measurement. check-eser.sh installs one tarball offline and exercises both audiences without peers or another installer.
<!-- SECTION:FINAL_SUMMARY:END -->
