---
id: TASK-413
title: Implement verified native asset loading
status: Done
assignee: []
created_date: '2026-12-30T19:08:29Z'
updated_date: '2026-12-30T19:46:47Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-409
  - TASK-412
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 416000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Provide a public loader for the versioned release manifest, explicit prefetch and local cache reuse. Keep imports free of network and process startup.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Tests reject tampering, unknown signatures, incorrect targets and interrupted downloads before execution.
- [x] #2 Concurrent cold loads safely share a verified result. Warm offline use succeeds and a cold offline miss gives recovery instructions.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Signature, target, integrity, concurrent cache and offline tests passed. The external smoke ran both bridge profiles and CLI binaries from a verified cache.
<!-- SECTION:FINAL_SUMMARY:END -->
