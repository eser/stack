---
id: TASK-419
title: Expose the remaining tools and CLI extension points
status: To Do
assignee: []
created_date: '2026-12-30T19:08:31Z'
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
- [ ] #1 A consumer registers a command and a workflow step using the same exports as the built-in implementations.
- [ ] #2 The candidate covers all mapped tools and runs eser, eser laroux and eser noskills without other workspace packages.
<!-- AC:END -->
