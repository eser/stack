---
id: TASK-448
title: Expand postsfx capabilities for JS consumers
status: Done
assignee: []
created_date: '2027-01-01T11:26:24Z'
updated_date: '2027-01-01T11:44:55Z'
labels:
  - migration
  - go
  - P2
milestone: m-12
dependencies: []
priority: low
ordinal: 451000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Expose more built-in post operations with typed bridge bindings.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Expose more built-in post operations with typed bridge bindings.
- [x] #2 Exercise operations offline and retain JS service injection.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Add typed postsGetPost and postsReply calls and injectable postActions. Resolve the reply parent inside postsfx to retain platform references. Offline injected success and failure tests and native invalid-handle checks pass without sending posts.
<!-- SECTION:NOTES:END -->
