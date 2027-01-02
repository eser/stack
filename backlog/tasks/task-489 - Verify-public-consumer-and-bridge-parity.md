---
id: TASK-489
title: Verify public consumer and bridge parity
status: Done
assignee: []
created_date: '2027-01-02T14:35:27Z'
updated_date: '2027-01-02T14:46:50Z'
labels:
  - infrastructure
  - P2
milestone: m-14
dependencies: []
priority: low
ordinal: 492000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Exercise offline, native and WASM with neutral fixtures and packed imports.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Exercise offline, native and WASM with neutral fixtures and packed imports.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Verified offline and packed Eser imports including both Ajan backends. Ran an independent Go 1.27.5 consumer with local module replacements and the network disabled.
<!-- SECTION:FINAL_SUMMARY:END -->
