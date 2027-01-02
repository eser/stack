---
id: TASK-477
title: Negotiate static asset representations
status: Done
assignee: []
created_date: '2027-01-02T14:35:23Z'
updated_date: '2027-01-02T14:46:48Z'
labels:
  - infrastructure
  - P0
milestone: m-14
dependencies: []
priority: high
ordinal: 480000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Serve compressed variants with distinct validators, quality and cache policy in Laroux.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Serve compressed variants with distinct validators, quality and cache policy in Laroux.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added HTTP representation selection and wired it into Laroux dist routes. Verified different tags, forbidden encodings, compressed responses and conditional HEAD.
<!-- SECTION:FINAL_SUMMARY:END -->
