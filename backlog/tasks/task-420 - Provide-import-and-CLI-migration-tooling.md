---
id: TASK-420
title: Provide import and CLI migration tooling
status: Done
assignee: []
created_date: '2026-12-30T19:08:32Z'
updated_date: '2026-12-30T20:00:24Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-419
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 423000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Use the mapping to rewrite supported imports and dependency manifests. Cover old scoped paths, standalone commands, templates and user documentation.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Fixtures cover type imports, subpaths, re-exports and unsupported dynamic cases with diagnostics. A second pass yields no edits.
- [x] #2 A migrated sample type-checks and runs from the candidate. Document legacy version freezes, peer installs and command changes.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Go token migration supports imports, types, re-exports and CLI names with diagnostics for dynamic expressions. An external migrated fixture ran and type-checked.
<!-- SECTION:FINAL_SUMMARY:END -->
