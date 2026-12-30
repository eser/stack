---
id: TASK-419
title: Expose the remaining tools and CLI extension points
status: Done
assignee: []
created_date: '2026-12-30T19:08:31Z'
updated_date: '2026-12-30T20:00:24Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-415
  - TASK-417
  - TASK-418
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 422000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Stage codebase, workflows, kit, shell, posts and remaining mapped tools. Route the eser bin through the public command contracts.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A consumer registers a command and a workflow step using the same exports as the built-in implementations.
- [x] #2 The candidate covers all mapped tools and runs eser, eser laroux and eser noskills without other workspace packages.
- [x] #3 All npx eser dispatch uses eser/shell, eser/logging and the public core streams, events, functions and primitives contracts. Preserve command arguments, output channel separation and exit codes.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A clean consumer registered a command and a workflow tool. The dispatcher uses the public shell, core and logging APIs and preserves arguments, streams and exit status.
<!-- SECTION:FINAL_SUMMARY:END -->
