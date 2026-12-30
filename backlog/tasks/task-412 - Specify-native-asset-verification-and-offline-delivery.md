---
id: TASK-412
title: Specify native asset verification and offline delivery
status: Done
assignee: []
created_date: '2026-12-30T19:08:29Z'
updated_date: '2026-12-30T19:25:51Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-408
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 415000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Document the archive contract for eser, noskills and ajan. Measure embedded and separate WASM options against m-6 and decision-45.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Record target matrix, immutable version and digest mapping, signing trust root, cache location, prefetch and offline behavior.
- [x] #2 Choose WASM placement from measured sizes and coverage. Preserve legacy updater archive names and both Go modules.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Recorded raw asset targets, package trust root, cache behavior and measured WASM placement in docs/agents/native-assets.md.
<!-- SECTION:FINAL_SUMMARY:END -->
