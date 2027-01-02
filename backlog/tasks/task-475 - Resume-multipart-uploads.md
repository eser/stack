---
id: TASK-475
title: Resume multipart uploads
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
ordinal: 478000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Skip held parts, renew expired destinations, retry and repair missing parts with cancellation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Skip held parts, renew expired destinations, retry and repair missing parts with cancellation.
- [x] #2 Verify with focused tests or reproducible consumer checks.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added resumeUpload with caller-owned readers, receipts and signing, bounded retries and two repair rounds. Tested refresh, skipped parts, abort and length mismatch.
<!-- SECTION:FINAL_SUMMARY:END -->
