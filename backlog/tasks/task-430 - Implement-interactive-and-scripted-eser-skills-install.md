---
id: TASK-430
title: Implement interactive and scripted eser skills install
status: Done
assignee: []
created_date: '2026-12-30T19:13:02Z'
updated_date: '2026-12-30T19:46:49Z'
labels:
  - skills
  - eser
milestone: m-10
dependencies:
  - TASK-429
documentation:
  - docs/adr/0013-skills-for-people-and-agents.md
ordinal: 433000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Use the public installer from the CLI. Offer searchable multi-selection and preview all destinations, dependencies and conflicts before confirmation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 TTY tests cover multiple choices, confirmation, cancel and repeat install. A dry run writes nothing.
- [x] #2 Without a terminal require explicit slugs and --dry-run or --yes. JSON stays parseable and --yes never overwrites local edits.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The external PTY selected multiple skills, declined and confirmed the plan, cancelled and repeated the installation. Noninteractive writes require explicit confirmation.
<!-- SECTION:FINAL_SUMMARY:END -->
