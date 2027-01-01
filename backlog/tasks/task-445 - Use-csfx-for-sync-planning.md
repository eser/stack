---
id: TASK-445
title: Use csfx for sync planning
status: Done
assignee: []
created_date: '2027-01-01T11:26:23Z'
updated_date: '2027-01-01T11:44:55Z'
labels:
  - migration
  - go
  - P1
milestone: m-12
dependencies: []
priority: medium
ordinal: 448000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Route compatible sync plans through the Go implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Route compatible sync plans through the Go implementation.
- [x] #2 Keep kubectl effects separate, preserve custom inputs and test the fallback.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Use csfx.PlanSync for JSON patches over selected values only. Resource reads, layered dotenv loading and missing-key hooks stay local. YAML and unavailable native renderers use JS. Native secret patch and custom-key coverage pass.
<!-- SECTION:NOTES:END -->
