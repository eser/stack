---
id: TASK-487
title: Forward bounded telemetry
status: Done
assignee: []
created_date: '2027-01-02T14:35:26Z'
updated_date: '2027-01-02T14:46:49Z'
labels:
  - infrastructure
  - P2
milestone: m-14
dependencies: []
priority: low
ordinal: 490000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Enforce payload and concurrency limits with injected destination and cancellation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Enforce payload and concurrency limits with injected destination and cancellation.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added httpfx.TelemetryHandler with POST, size, slot and deadline limits. Verified overload, oversize and successful delivery.
<!-- SECTION:FINAL_SUMMARY:END -->
