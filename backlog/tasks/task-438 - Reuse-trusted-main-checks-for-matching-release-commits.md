---
id: TASK-438
title: Reuse trusted main checks for matching release commits
status: Done
assignee: []
created_date: '2026-12-31T06:37:01Z'
updated_date: '2026-12-31T06:53:42Z'
labels:
  - ci
  - performance
  - P2
milestone: m-11
dependencies:
  - TASK-433
  - TASK-436
priority: low
ordinal: 441000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Avoid duplicate work for identical commits without trusting unverified runs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Require a successful trusted main run for the exact SHA and matching workflow and checks.
- [x] #2 Test missing, stale, failed, untrusted and in-progress runs with safe fallback. Preserve recovery semantics.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Trusted main checks are limited to successful same-repository pushes for this workflow and exact commit. Pending, missing, incomplete, failed, mismatched and fork fixtures fall back to full validation. No artifacts are imported. Checked 128 local trigger and gate combinations including both recovery modes. actionlint, pnpm ok and pnpm preflight passed.
<!-- SECTION:NOTES:END -->
