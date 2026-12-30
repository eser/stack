---
id: TASK-421
title: Verify public extension parity outside the workspace
status: To Do
assignee: []
created_date: '2026-12-30T19:08:32Z'
updated_date: '2026-12-30T19:13:03Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-419
  - TASK-431
documentation:
  - docs/adr/0012-single-eser-package.md
  - docs/adr/0013-skills-for-people-and-agents.md
ordinal: 424000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Install the candidate in isolated npm and pnpm consumers without repository aliases. Audit the complete public API and optional peer matrix.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every mapped entry resolves at runtime and in declarations with its declared peers. No private package or legacy workspace reference remains.
- [ ] #2 Exercise external replacements and test helpers. Report size and install regressions against the baseline and diff stable API paths.
<!-- AC:END -->
