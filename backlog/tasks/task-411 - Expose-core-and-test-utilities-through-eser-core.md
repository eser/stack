---
id: TASK-411
title: Expose core and test utilities through eser/core
status: Done
assignee: []
created_date: '2026-12-30T19:08:28Z'
updated_date: '2026-12-30T19:46:47Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-410
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 414000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Stage the core family and the private test-kit as public modules. Preserve low-level paths, mocks and assertions. Separate optional runtime adapters from pure code.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A clean consumer runs tests with public assertions and fakes and imports core without React, SDKs or native assets.
- [x] #2 The export map covers every core entry and the compiled types resolve without workspace aliases.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Verified the core paths, assertions, test utilities and a fake bridge from an external installation. No peers or native files needed for these imports.
<!-- SECTION:FINAL_SUMMARY:END -->
