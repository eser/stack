---
id: TASK-478
title: Decode strict HTTP JSON bodies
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
ordinal: 481000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Reject trailing documents, oversized input and unknown fields without changing permissive decoding.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Reject trailing documents, oversized input and unknown fields without changing permissive decoding.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added httpfx.ParseJSONBodyStrict using formatfx and the server ceiling. Verified oversized and unknown fields, trailing documents and valid input.
<!-- SECTION:FINAL_SUMMARY:END -->
