---
id: TASK-415
title: Expose AI services and optional provider adapters
status: Done
assignee: []
created_date: '2026-12-30T19:08:30Z'
updated_date: '2026-12-30T20:00:23Z'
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
- [x] #1 A consumer replaces a completion provider without any installed SDK using only published types.
- [x] #2 Each supported provider passes an offline fixture with its declared dependencies. Missing peers affect only that adapter.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Verified a custom registry factory, missing SDK isolation and offline model creation with all eight TypeScript adapter factories from the packed consumer.
<!-- SECTION:FINAL_SUMMARY:END -->
