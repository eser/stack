---
id: TASK-433
title: Run preflight and native builds alongside validation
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
ordinal: 436000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Start independent read-only work early. Keep release writes behind the verified tag and validation gate.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Validation, preflight and native builds can overlap on a tag. Ordinary pushes cannot publish.
- [x] #2 Check full and post-publish recovery paths and ensure failed required checks prevent writes.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Checked 112 local gate combinations across branch, PR, tag, full and post-publish events, including failure and cancellation. actionlint and pnpm ok passed. Hosted timings require a new run.
<!-- SECTION:NOTES:END -->
