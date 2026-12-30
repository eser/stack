---
id: TASK-408
title: Map every existing export and command to eser
status: Done
assignee: []
created_date: '2026-12-30T19:08:25Z'
updated_date: '2026-12-30T19:21:12Z'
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
- [x] #1 A machine-readable map covers every legacy specifier, binary, test helper and platform target with its destination or migration action.
- [x] #2 Record baseline tarball sizes, clean installs and CI timings with reproducible commands and agreed regression limits.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
ADRs 0012 and 0013 accepted on 2026-12-30. Cap the compressed candidate at 120% of the 34 legacy libraries combined and require a faster comparable release. Use eser/shell and eser/logging at the CLI boundary.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Generated all 249 export mappings, four command routes and 16 platform asset groups. Recorded 1231812 bytes, the 1478174-byte cap and the 1876-second comparison in docs/agents/eser-migration.md. The clean consumer passed all runtime and declaration checks after isolating Flight server conditions.
<!-- SECTION:FINAL_SUMMARY:END -->
