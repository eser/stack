---
id: TASK-455
title: Add opt-in strict JSON decoding
status: Done
assignee: []
created_date: '2027-01-02T13:04:35Z'
updated_date: '2027-01-02T13:21:47Z'
labels:
  - infrastructure
  - formatfx
  - P0
milestone: m-13
dependencies: []
priority: high
ordinal: 458000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Add a typed strict decoder alongside the existing document and streaming formats.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Check byte and nesting limits, UTF-8, duplicate and unknown keys, exact casing and trailing values with field paths.
- [x] #2 Support opt-in canonical validation and value validation. Exercise malformed input and preserve permissive readers.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added formatfx.ValidateJSON and DecodeStrict with limits, canonical checks, field matching and optional Validate. Existing format readers retain their defaults.
<!-- SECTION:FINAL_SUMMARY:END -->
