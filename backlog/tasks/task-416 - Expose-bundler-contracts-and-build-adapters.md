---
id: TASK-416
title: Expose bundler contracts and build adapters
status: To Do
assignee: []
created_date: '2026-12-30T19:08:30Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-411
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 419000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Stage the generic bundler under eser/bundler and publish the compilation ports, implementations and fakes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 An external plugin compiles a fixture using public entry points.
- [ ] #2 Generic imports stay independent of React and Laroux. Native tooling loads only for the selected adapter.
<!-- AC:END -->
