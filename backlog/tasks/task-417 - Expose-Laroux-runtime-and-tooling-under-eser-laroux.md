---
id: TASK-417
title: Expose Laroux runtime and tooling under eser/laroux
status: To Do
assignee: []
created_date: '2026-12-30T19:08:31Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-414
  - TASK-416
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 420000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Map framework, React, server and build paths in the candidate. Preserve RSC conditions and separate client, server and CLI imports.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A clean fixture runs development, build and serve using the documented peers and candidate package.
- [ ] #2 Client output excludes server and CLI dependencies. A consumer replaces a framework adapter through its public port.
<!-- AC:END -->
