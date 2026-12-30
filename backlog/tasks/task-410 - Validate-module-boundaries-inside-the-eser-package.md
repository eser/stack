---
id: TASK-410
title: Validate module boundaries inside the eser package
status: To Do
assignee: []
created_date: '2026-12-30T19:08:28Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-409
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 413000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Extend codebasefx import checks to understand public self references, cycles and business ownership. Preserve current checks during migration.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Fixtures accept declared cross-module paths and reject hidden aliases, undeclared paths, business to adapter imports and cycles.
- [ ] #2 Existing Laroux client, server and bundler constraints still catch violations under the new names.
<!-- AC:END -->
