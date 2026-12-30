---
id: TASK-428
title: Implement eser skills list and read for people and agents
status: To Do
assignee: []
created_date: '2026-12-30T19:13:01Z'
labels:
  - skills
  - eser
milestone: m-10
dependencies:
  - TASK-427
documentation:
  - docs/adr/0013-skills-for-people-and-agents.md
ordinal: 431000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Reserve skills in the Go CLI. Add grouped listing, searchable topic selection and slug reads with human, agent and all views. Keep JSON independent of audience.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 TTY, piped Markdown and JSON fixtures cover both audiences, unknown and absent slugs, fallback and no prompts outside a terminal.
- [ ] #2 List and read work offline without project writes or script execution. Human output preserves source links and agent output matches SKILL.md.
<!-- AC:END -->
