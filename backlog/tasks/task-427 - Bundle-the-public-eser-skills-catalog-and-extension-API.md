---
id: TASK-427
title: Bundle the public eser/skills catalog and extension API
status: Done
assignee: []
created_date: '2026-12-30T19:13:01Z'
updated_date: '2026-12-30T19:46:48Z'
labels:
  - skills
  - eser
milestone: m-10
dependencies:
  - TASK-409
  - TASK-425
  - TASK-426
documentation:
  - docs/adr/0013-skills-for-people-and-agents.md
ordinal: 430000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Generate an offline versioned snapshot from public skill documents only. Expose catalog and installation business contracts, adapters and fixtures. Exclude persona code, live refresh and approach record integration, which remain gated by TASK-341 under ADR 0010.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A clean npm consumer lists and reads bundled skills and substitutes its own source and renderer using public paths.
- [x] #2 The standalone CLI and package consume the same version and digests. Checks reject duplicate slugs, broken links, missing dependencies and private records.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Go generates the versioned snapshot and digests. An offline npm consumer supplied a custom source and renderer and verified the installed content.
<!-- SECTION:FINAL_SUMMARY:END -->
