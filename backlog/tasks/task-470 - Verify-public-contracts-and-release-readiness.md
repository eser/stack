---
id: TASK-470
title: Verify public contracts and release readiness
status: Done
assignee: []
created_date: '2027-01-02T13:04:40Z'
updated_date: '2027-01-02T13:34:19Z'
labels:
  - infrastructure
  - verification
  - P2
milestone: m-13
dependencies:
  - TASK-454
  - TASK-455
  - TASK-456
  - TASK-457
  - TASK-458
  - TASK-459
  - TASK-460
  - TASK-461
  - TASK-462
  - TASK-463
  - TASK-464
  - TASK-465
  - TASK-466
  - TASK-467
  - TASK-468
  - TASK-469
priority: low
ordinal: 473000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Validate the one-way transfer using neutral fixtures and independent consumers in this repository only.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Run pnpm ok and pnpm preflight, verify Go and JS public imports, and compare package size, startup and dependency counts with 1f875f3c.
- [x] #2 Confirm the source application remains untouched, no product code or data is embedded, and no new release unit or runtime npm dependency is required.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Verified independent Go imports via local replacements, native and WASM backends, and offline JS consumers on macOS arm64. Compared with 1f875f3c, the final split package grew from 1329676 to 1332894 bytes with 840 to 843 exports. Both have zero required runtime npm dependencies and 16 optional peers. Direct Go requirements stayed at 39 and indirect requirements increased from 233 to 234. Before the JS module split the median local eser --version startup was 9.73 vs 9.79 ms over 40 interleaved runs per build after five warmups. The source application stayed unchanged. No release was created.
<!-- SECTION:FINAL_SUMMARY:END -->
