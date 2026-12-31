---
id: TASK-439
title: Track CI and release performance regressions
status: Done
assignee: []
created_date: '2026-12-31T06:37:02Z'
updated_date: '2026-12-31T06:53:42Z'
labels:
  - ci
  - performance
  - P2
milestone: m-11
dependencies:
  - TASK-432
  - TASK-433
  - TASK-434
  - TASK-436
  - TASK-437
  - TASK-438
priority: low
ordinal: 442000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Compare fresh builds separately from retries and resumed releases.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Report progress against 600 seconds for releases and 300 seconds for main, including queue and runner time.
- [x] #2 Warn on regressions without interrupting a publication. Document the hosted measurements and cost tradeoffs.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Replayed the v6.0.1 GitHub API attempts. Run 52890052661 measured 724s elapsed and 1348 runner seconds on main. Run 52890233841 measured 1291s elapsed and 1326 runner seconds on release. Tested budget thresholds, skips, failures and retries offline. The summary is advisory. Updated docs/agents/release-and-ci.md. New hosted results remain unmeasured until the workflow runs. pnpm ok and pnpm preflight passed.
<!-- SECTION:NOTES:END -->
