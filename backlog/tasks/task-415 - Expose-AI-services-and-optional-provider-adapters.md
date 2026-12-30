---
id: TASK-415
title: Expose AI services and optional provider adapters
status: To Do
assignee: []
created_date: '2026-12-30T19:08:30Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-414
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 418000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Map AI and agents into eser/ai. Put consumed ports beside services under business and isolate SDKs under adapters.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A consumer replaces a completion provider without any installed SDK using only published types.
- [ ] #2 Each supported provider passes an offline fixture with its declared dependencies. Missing peers affect only that adapter.
<!-- AC:END -->
