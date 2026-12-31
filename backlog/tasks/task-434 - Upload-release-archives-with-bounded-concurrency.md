---
id: TASK-434
title: Upload release archives with bounded concurrency
status: Done
assignee: []
created_date: '2026-12-31T06:37:00Z'
updated_date: '2026-12-31T06:41:25Z'
labels:
  - ci
  - performance
  - P0
milestone: m-11
dependencies: []
priority: high
ordinal: 437000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Reduce the 124 seconds spent serially uploading 41 files in v6.0.1.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Limit concurrent uploads to four and preserve per-file timeouts, retries and error reporting.
- [x] #2 Test transient and permanent failures offline. Publish the draft only after every upload succeeds.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Verified retries and worker limits offline. With 41 simulated files and 100ms latency, the old loop took 5.351s and four workers took 1.432s. Permanent failures block publication. pnpm ok passed.
<!-- SECTION:NOTES:END -->
