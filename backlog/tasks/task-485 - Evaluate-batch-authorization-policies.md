---
id: TASK-485
title: Evaluate batch authorization policies
status: Done
assignee: []
created_date: '2027-01-02T14:35:25Z'
updated_date: '2027-01-02T14:46:49Z'
labels:
  - infrastructure
  - P2
milestone: m-14
dependencies: []
priority: low
ordinal: 488000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Load facts once and return an explicit decision for each key with default denial.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Load facts once and return an explicit decision for each key with default denial.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added httpfx.BatchPolicy with deduplicated keys, one scoped load and default denial. Verified missing keys and extra returned facts.
<!-- SECTION:FINAL_SUMMARY:END -->
