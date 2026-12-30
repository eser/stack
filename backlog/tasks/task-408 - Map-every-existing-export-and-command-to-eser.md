---
id: TASK-408
title: Map every existing export and command to eser
status: To Do
assignee: []
created_date: '2026-12-30T19:08:25Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies: []
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 411000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Inventory pkg/@eserstack manifests, source entry points, recipes and downstream consumers. Reconcile active m-6 and m-7 work and record the owner decision on ADR 0012 before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A machine-readable map covers every legacy specifier, binary, test helper and platform target with its destination or migration action.
- [ ] #2 Record baseline tarball sizes, clean installs and CI timings with reproducible commands and agreed regression limits.
<!-- AC:END -->
