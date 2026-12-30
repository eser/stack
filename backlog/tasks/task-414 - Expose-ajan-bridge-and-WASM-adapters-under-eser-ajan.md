---
id: TASK-414
title: Expose ajan bridge and WASM adapters under eser/ajan
status: Done
assignee: []
created_date: '2026-12-30T19:08:29Z'
updated_date: '2026-12-30T19:46:48Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-411
  - TASK-413
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 417000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Wire the public bridge to verified assets. Preserve the Go and TypeScript boundary from ADR 0011.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Exercise native and WASM adapters with shared fixtures and assert UNSUPPORTED_IN_WASM for unsupported calls.
- [x] #2 A consumer supplies a fake using the public contract. Loading the contract alone never initializes FFI.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The external fixture loads a public fake, compares formatList on native and WASM and checks UNSUPPORTED_IN_WASM for terminal.
<!-- SECTION:FINAL_SUMMARY:END -->
