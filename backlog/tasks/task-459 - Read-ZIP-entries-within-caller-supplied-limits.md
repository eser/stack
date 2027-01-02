---
id: TASK-459
title: Read ZIP entries within caller-supplied limits
status: Done
assignee: []
created_date: '2027-01-02T13:04:36Z'
updated_date: '2027-01-02T13:21:48Z'
labels:
  - infrastructure
  - archivefx
  - P1
milestone: m-13
dependencies: []
priority: medium
ordinal: 462000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Offer bounded ZIP inspection and streaming reads independent of product file layouts.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Bound central directory work, entries, paths, types, sizes and expansion ratio before extraction.
- [x] #2 Test malformed directories, duplicate paths, truncated data and declared versus observed sizes.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added archivefx.InspectZIP and Entry.Copy. Ordinary single-disk ZIP files are checked before streaming. ZIP64 is unsupported. Tests cover path, size, directory and content mismatches.
<!-- SECTION:FINAL_SUMMARY:END -->
