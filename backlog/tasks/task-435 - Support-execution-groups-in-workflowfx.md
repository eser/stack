---
id: TASK-435
title: Support execution groups in workflowfx
status: Done
assignee: []
created_date: '2026-12-31T06:37:00Z'
updated_date: '2026-12-31T06:53:42Z'
labels:
  - ci
  - performance
  - P1
milestone: m-11
dependencies: []
priority: medium
ordinal: 438000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Expose named step groups for reusable workflows and the CLI.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Group selection runs matching steps in order and fails for unknown groups.
- [x] #2 Cover unfiltered runs and interaction with existing filters in tests.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Added the public Group directive and RunOptions.Selects to workflowfx, both JSON schemas, the builder and the CLI. Group and only filters intersect. Builder, CLI, unmatched-selection and unfiltered tests passed, as did pnpm ok and pnpm preflight.
<!-- SECTION:NOTES:END -->
