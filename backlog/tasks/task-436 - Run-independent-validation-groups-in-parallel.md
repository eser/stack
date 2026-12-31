---
id: TASK-436
title: Run independent validation groups in parallel
status: Done
assignee: []
created_date: '2026-12-31T06:37:01Z'
updated_date: '2026-12-31T06:53:42Z'
labels:
  - ci
  - performance
  - P1
milestone: m-11
dependencies:
  - TASK-432
  - TASK-435
priority: medium
ordinal: 439000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Use the same manifest locally and in CI. Keep pnpm ok as the full local gate.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Run conventions, TypeScript, Go checks and Go race tests independently. All must pass.
- [x] #2 Verify step coverage and coverage reporting against the original gate.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Compared the matrix with all 36 steps in the original pnpm ok log. Independent CLI invocations passed 22 conventions, 10 TypeScript, 3 Go checks and 1 Go test step. LCOV was 1454352 bytes. Main smoke jobs can run concurrently. actionlint, pnpm ok and pnpm preflight passed.
<!-- SECTION:NOTES:END -->
