---
id: TASK-409
title: Build a local eser tarball with explicit subpath exports
status: Done
assignee: []
created_date: '2026-12-30T19:08:27Z'
updated_date: '2026-12-30T19:25:50Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-408
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 412000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Stage a single candidate from current sources without changing the live publish workflow. Start with a pure core module and the separate bin.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Generate JavaScript and declaration entries from the map and reject collisions or missing files.
- [x] #2 A clean project imports eser and eser/core/fp without I/O or CLI startup. The tarball version matches VERSION.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Built the local tarball with separate root, subpath and bin. An external offline npm install loaded 56 fp exports and returned 5.1.0 from the bin.
<!-- SECTION:FINAL_SUMMARY:END -->
