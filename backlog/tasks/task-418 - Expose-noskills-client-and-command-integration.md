---
id: TASK-418
title: Expose noskills client and command integration
status: Done
assignee: []
created_date: '2026-12-30T19:08:31Z'
updated_date: '2026-12-30T20:00:24Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-414
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 421000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Stage the client and transport paths and resolve the verified noskills executable without installing a second npm package.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An external client runs protocol fixtures through eser/noskills.
- [x] #2 The eser noskills command works offline after prefetch and needs no globally installed launcher.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Ran a GET /api/projects fixture with a custom transport and the verified noskills CLI offline from the local tarball.
<!-- SECTION:FINAL_SUMMARY:END -->
