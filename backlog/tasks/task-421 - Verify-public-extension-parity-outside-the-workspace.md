---
id: TASK-421
title: Verify public extension parity outside the workspace
status: Done
assignee: []
created_date: '2026-12-30T19:08:32Z'
updated_date: '2026-12-30T20:00:25Z'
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
- [x] #1 Every mapped entry resolves at runtime and in declarations with its declared peers. No private package or legacy workspace reference remains.
- [x] #2 Exercise external replacements and test helpers. Report size and install regressions against the baseline and diff stable API paths.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Compared all 249 original keys, exercised external replacements, checked public declarations and loaded the entry points with the appropriate peers and Flight conditions. Worker and browser entry scripts run in their specialized contexts.
<!-- SECTION:FINAL_SUMMARY:END -->
