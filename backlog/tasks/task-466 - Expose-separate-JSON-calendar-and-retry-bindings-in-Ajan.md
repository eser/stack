---
id: TASK-466
title: Expose separate JSON, calendar and retry bindings in Ajan
status: Done
assignee: []
created_date: '2027-01-02T13:04:38Z'
updated_date: '2027-01-02T13:34:19Z'
labels:
  - infrastructure
  - ajan
  - P2
milestone: m-13
dependencies:
  - TASK-455
  - TASK-456
  - TASK-462
priority: low
ordinal: 469000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Share deterministic JSON validation, calendar and retry operations through the existing bridge where practical.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Keep native and WASM results consistent on shared fixtures and expose typed errors.
- [x] #2 Avoid process or filesystem privileges in pure operations and retain existing bridge compatibility.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Registered formatValidateJSON, calendarNext and retryDelay separately. Ajan exposes jsonAdapter, calendarAdapter and resilienceAdapter over the chosen native or WASM library. Both backends passed shared fixtures and the WASI profile passed the size and import gates.
<!-- SECTION:FINAL_SUMMARY:END -->
