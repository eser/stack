---
id: TASK-467
title: Publish public JavaScript entry points for shared capabilities
status: Done
assignee: []
created_date: '2027-01-02T13:04:39Z'
updated_date: '2027-01-02T13:34:19Z'
labels:
  - infrastructure
  - eser
  - P2
milestone: m-13
dependencies:
  - TASK-466
priority: low
ordinal: 470000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Expose portable capabilities in the existing eser export tree with explicit adapter selection.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Verify imports from a fresh packed consumer, including custom adapters, cancellation and browser-safe offline paths.
- [x] #2 Keep one npm artifact and no new runtime npm dependencies. Document runtime-specific limitations.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Published entry points in the local eser package candidate for eser/formats/json, eser/core/calendar and eser/core/resilience. Each accepts an independent synchronous adapter. Named zones use Temporal and UTC works without it. Packed native and WASM consumers passed gap, overlap, elapsed-time and non-hour offset checks. A separate strict TypeScript consumer compiled against the packed declarations.
<!-- SECTION:FINAL_SUMMARY:END -->
