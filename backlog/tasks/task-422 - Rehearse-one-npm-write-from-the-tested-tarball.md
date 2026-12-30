---
id: TASK-422
title: Rehearse one npm write from the tested tarball
status: In Progress
assignee: []
created_date: '2026-12-30T19:08:32Z'
updated_date: '2026-12-30T20:06:40Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-420
  - TASK-421
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 425000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Build a dry-run release using local registry and asset fixtures. Parallelize independent builds and reuse checked outputs. Keep production publication disabled.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An asset failure prevents publication. A simulated retry skips matching integrity, stops on mismatch and never rebuilds the tested tarball.
- [ ] #2 Record elapsed and queue times against the baseline. Verify one npm write, offline installs, updater, Homebrew and Nix compatibility.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The offline publication fixture rejects a missing or corrupt payload, performs one simulated write, skips matching integrity and rejects mismatches. v5.1.0 started the first runner after 1 second and completed in 1876 seconds. Local preflight improved from 58.808 to 41.312 seconds. Hosted elapsed and queue times remain unmeasured for this revision.

Final host preflight took 31.290 seconds with warm caches. The tarball was 1327300 bytes. Offline npx read output matched the Go command byte for byte, install wrote two selected entries and updater, Homebrew and Nix dry runs passed. Validated the 16-target manifest with synthetic payloads and real host builds. Keep criterion 2 open pending a comparable GitHub Actions release run.
<!-- SECTION:NOTES:END -->
