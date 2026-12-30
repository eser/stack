---
id: TASK-429
title: Plan and apply project-local skill installs
status: Done
assignee: []
created_date: '2026-12-30T19:13:01Z'
updated_date: '2026-12-30T19:46:48Z'
labels:
  - skills
  - eser
milestone: m-10
dependencies:
  - TASK-427
documentation:
  - docs/adr/0013-skills-for-people-and-agents.md
ordinal: 432000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Expose installation planning and application through eser/skills with explicit filesystem adapters. Resolve selected topics and required files from the bundled snapshot.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A fresh .agents/skills tree passes a compatible reader. Identical installs are no-ops and edited files remain untouched.
- [x] #2 Tests cover traversal, symlink escapes, collisions, cancellation and rollback. Record installed digests and never execute bundled scripts.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Tested digests, identical reinstalls, edits, path traversal, symlinks and rollback. All bundled agent entries install in a clean tree.
<!-- SECTION:FINAL_SUMMARY:END -->
