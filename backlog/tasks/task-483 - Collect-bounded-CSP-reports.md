---
id: TASK-483
title: Collect bounded CSP reports
status: Done
assignee: []
created_date: '2027-01-02T14:35:25Z'
updated_date: '2027-01-02T14:46:49Z'
labels:
  - infrastructure
  - P1
milestone: m-14
dependencies: []
priority: medium
ordinal: 486000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Normalize both browser formats, redact locations and enforce limits.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Normalize both browser formats, redact locations and enforce limits.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added reports.parseReports and collectReports for legacy and batched violations with input bounds, admission control and origin-only locations. Tested both formats.
<!-- SECTION:FINAL_SUMMARY:END -->
