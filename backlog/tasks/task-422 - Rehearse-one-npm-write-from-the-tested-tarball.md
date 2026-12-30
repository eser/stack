---
id: TASK-422
title: Rehearse one npm write from the tested tarball
status: To Do
assignee: []
created_date: '2026-12-30T19:08:32Z'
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
- [ ] #1 An asset failure prevents publication. A simulated retry skips matching integrity, stops on mismatch and never rebuilds the tested tarball.
- [ ] #2 Record elapsed and queue times against the baseline. Verify one npm write, offline installs, updater, Homebrew and Nix compatibility.
<!-- AC:END -->
