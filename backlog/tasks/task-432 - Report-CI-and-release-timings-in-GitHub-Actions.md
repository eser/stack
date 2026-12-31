---
id: TASK-432
title: Report CI and release timings in GitHub Actions
status: Done
assignee: []
created_date: '2026-12-31T06:36:59Z'
updated_date: '2026-12-31T06:41:25Z'
labels:
  - ci
  - performance
  - P0
milestone: m-11
dependencies: []
priority: high
ordinal: 435000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Measure the v6.0.1 baseline against comparable runs. Include failures without blocking publication.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Report elapsed time, initial queue, job and step durations and aggregate runner time in the step summary.
- [x] #2 Exercise overlapping jobs, skipped checks and failed jobs with fixtures. Compare against run 52890233841.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Replayed the attempt API for run 52890233841. Elapsed 1291s, first runner 4s and aggregate runner time 1326s. The offline fixture covers overlapping jobs, pagination, skips and failures. pnpm ok passed.
<!-- SECTION:NOTES:END -->
