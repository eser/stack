---
id: TASK-476
title: Classify HTTP retries
status: Done
assignee: []
created_date: '2027-01-02T14:35:22Z'
updated_date: '2027-01-02T14:46:47Z'
labels:
  - infrastructure
  - P0
milestone: m-14
dependencies: []
priority: high
ordinal: 479000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Allow bounded response inspection, delay caps and replayable request factories.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Allow bounded response inspection, delay caps and replayable request factories.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added Go ResponsePolicy.DoClassified and requestWithPolicy with a bounded response preview, fresh request factories and capped delays. Tested rate-limited and denied responses.
<!-- SECTION:FINAL_SUMMARY:END -->
