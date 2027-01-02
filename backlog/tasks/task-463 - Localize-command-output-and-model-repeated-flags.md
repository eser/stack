---
id: TASK-463
title: Localize command output and model repeated flags
status: Done
assignee: []
created_date: '2027-01-02T13:04:37Z'
updated_date: '2027-01-02T13:21:48Z'
labels:
  - infrastructure
  - clifx
  - P1
milestone: m-13
dependencies: []
priority: medium
ordinal: 466000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Expose optional message formatting and distinct list and repeated flags on public command descriptors.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Test translated help and usage errors, flag order, repeated values and values containing commas.
- [x] #2 Preserve current JSON output, completion, aliases and exit codes.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added clifx.App.Translate, Repeated and CommaList. Existing defaults stay unchanged. Tests check translated help, usage errors, order and literal commas.
<!-- SECTION:FINAL_SUMMARY:END -->
