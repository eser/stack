---
id: TASK-469
title: Refresh stable workspace dependencies and tooling
status: Done
assignee: []
created_date: '2027-01-02T13:04:39Z'
updated_date: '2027-01-02T13:22:09Z'
labels:
  - infrastructure
  - npm
  - P0
milestone: m-13
dependencies: []
priority: high
ordinal: 472000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Upgrade existing npm dependencies and pinned tools with pnpm. Check peer ranges, workspace references and consumer recipes together.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Select the latest compatible stable releases and record blockers for breaking upgrades. Preserve workspace protocols and update the lockfile through pnpm.
- [x] #2 Verify frozen install, formatting, type checks, tests and packed peer installation. Keep the project release version unchanged.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Updated 12 workspace dependencies and tools with pnpm, including TypeScript 7.1.2, rolldown 1.6 and AI SDKs. Retained the pinned Node and pnpm 11.18.0 toolchain. A pnpm 12 migration and prereleases are outside this compatible refresh. Frozen install, checks and packed peers passed.
<!-- SECTION:FINAL_SUMMARY:END -->
