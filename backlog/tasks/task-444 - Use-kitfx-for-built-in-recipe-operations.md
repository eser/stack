---
id: TASK-444
title: Use kitfx for built-in recipe operations
status: Done
assignee: []
created_date: '2027-01-01T11:26:23Z'
updated_date: '2027-01-01T11:44:54Z'
labels:
  - migration
  - go
  - P1
milestone: m-12
dependencies: []
priority: medium
ordinal: 447000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Dispatch compatible stock operations through kitfx and keep interactive and custom ports public.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Dispatch compatible stock operations through kitfx and keep interactive and custom ports public.
- [x] #2 Verify options, dry runs and errors without repeating side effects.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Expose kit.stock.createRecipes and eser/kit/recipes/stock for list and apply, keeping custom ports and interactive paths local. Only a known registry-read failure can fall back after invoking kitNewProject. Fake error and real offline native registry dry-run checks pass.
<!-- SECTION:NOTES:END -->
