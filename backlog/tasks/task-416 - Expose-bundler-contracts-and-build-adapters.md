---
id: TASK-416
title: Expose bundler contracts and build adapters
status: Done
assignee: []
created_date: '2026-12-30T19:08:30Z'
updated_date: '2026-12-30T20:00:24Z'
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
- [x] #1 An external plugin compiles a fixture using public entry points.
- [x] #2 Generic imports stay independent of React and Laroux. Native tooling loads only for the selected adapter.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A consumer compiles its own BundlerPlugin, imports the bundler without optional peers and uses the Rolldown adapter during a real app build.
<!-- SECTION:FINAL_SUMMARY:END -->
