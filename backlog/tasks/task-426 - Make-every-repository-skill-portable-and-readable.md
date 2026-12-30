---
id: TASK-426
title: Make every repository skill portable and readable
status: To Do
assignee: []
created_date: '2026-12-30T19:13:00Z'
labels:
  - skills
  - eser
milestone: m-10
dependencies:
  - TASK-424
documentation:
  - docs/adr/0013-skills-for-people-and-agents.md
ordinal: 429000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Provide a human entry or shared fallback for each current SKILL.md. Audit workflow-practices and documentation-conventions first. Keep only one source of each rule.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every topic has valid frontmatter, a short agent entry and a readable guide or shared fallback. Linked files and required skills resolve.
- [ ] #2 No installation assumes this checkout or silently applies repository-specific paths, permissions or commands to a consuming project.
<!-- AC:END -->
