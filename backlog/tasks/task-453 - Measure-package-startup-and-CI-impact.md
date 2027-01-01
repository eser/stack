---
id: TASK-453
title: Measure package, startup and CI impact
status: Done
assignee: []
created_date: '2027-01-01T11:26:26Z'
updated_date: '2027-01-01T11:44:56Z'
labels:
  - migration
  - go
  - P2
milestone: m-12
dependencies: []
priority: low
ordinal: 456000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Compare source size, public paths, CLI loading and tarball size with the pre-migration snapshot.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Compare source size, public paths, CLI loading and tarball size with the pre-migration snapshot.
- [x] #2 Record actual results and remaining deltas against the 10000 line target. Run full checks and consumer preflight.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Compared f84fb491 to the working tree using physical lines of regular JS and TS sources including tests, counting the linked launcher once. 1194 to 1186 files, 207749 to 205320 lines, down 2429. The 10000-line goal remains short by 7571. Retained userland callbacks, custom loaders, fallback parsers and portable paths. Offline skills list loaded 106 to 77 modules and 498612 to 305441 JS bytes. Exports rose from 838 to 840 with zero prior targets changed. Zero direct runtime dependencies and 16 optional peers. Candidate tgz grew from 1327909 to 1329674 bytes, below the 1478174 limit. pnpm ok, pnpm preflight, actionlint and git diff --check pass locally. Hosted CI duration remains unmeasured pending push.
<!-- SECTION:NOTES:END -->
