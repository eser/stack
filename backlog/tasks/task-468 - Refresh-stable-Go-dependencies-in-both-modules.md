---
id: TASK-468
title: Refresh stable Go dependencies in both modules
status: Done
assignee: []
created_date: '2027-01-02T13:04:39Z'
updated_date: '2027-01-02T13:22:08Z'
labels:
  - infrastructure
  - go
  - P0
milestone: m-13
dependencies: []
priority: high
ordinal: 471000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Update existing root and bridge dependencies and tools to recent stable compatible releases. Preserve local replacements and shared release versioning.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Use Go tooling to reconcile sums, check local forks and regenerate the Nix vendor hash when needed. Record deferred majors and prereleases.
- [x] #2 Verify both module graphs, run race tests, lint and vulnerability checks, and exercise native and WASM builds.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Updated 26 direct root dependencies, the pinned Go tools and bridge sums. Kept go1.27.5 and local replacements. Stayed on compatible module paths without opting into prereleases. Regenerated the Nix vendor hash. Both graphs verified, govulncheck reported no findings, native and WASM built.
<!-- SECTION:FINAL_SUMMARY:END -->
