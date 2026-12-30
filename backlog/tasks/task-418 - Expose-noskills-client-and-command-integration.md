---
id: TASK-418
title: Expose noskills client and command integration
status: To Do
assignee: []
created_date: '2026-12-30T19:08:31Z'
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
- [ ] #1 An external client runs protocol fixtures through eser/noskills.
- [ ] #2 The eser noskills command works offline after prefetch and needs no globally installed launcher.
<!-- AC:END -->
