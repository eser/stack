---
id: TASK-429
title: Plan and apply project-local skill installs
status: To Do
assignee: []
created_date: '2026-12-30T19:13:01Z'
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
- [ ] #1 A fresh .agents/skills tree passes a compatible reader. Identical installs are no-ops and edited files remain untouched.
- [ ] #2 Tests cover traversal, symlink escapes, collisions, cancellation and rollback. Record installed digests and never execute bundled scripts.
<!-- AC:END -->
