---
id: TASK-430
title: Implement interactive and scripted eser skills install
status: To Do
assignee: []
created_date: '2026-12-30T19:13:02Z'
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
- [ ] #1 TTY tests cover multiple choices, confirmation, cancel and repeat install. A dry run writes nothing.
- [ ] #2 Without a terminal require explicit slugs and --dry-run or --yes. JSON stays parseable and --yes never overwrites local edits.
<!-- AC:END -->
