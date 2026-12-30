---
id: TASK-423
title: Switch release tooling and repository consumers to eser
status: Done
assignee: []
created_date: '2026-12-30T19:08:33Z'
updated_date: '2026-12-30T20:06:40Z'
labels:
  - migration
  - eser
milestone: m-10
dependencies:
  - TASK-422
documentation:
  - docs/adr/0012-single-eser-package.md
ordinal: 426000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
After owner approval, switch manifests, validators, recipes, version tooling, agent guidance and CI to the rehearsed distribution. Coordinate changes across packages per workflow-practices.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 pnpm ok and pnpm preflight pass with one publish target and no platform npm writes. CI retains OIDC, provenance and release resume support.
- [x] #2 Document pre-publish rollback, post-publish correction and legacy name retention. Leave publication and deprecation to the owner.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The release workflow contains one npm publish of the tested tarball, with OIDC, provenance, digest checks and resume handling. Updated recipes, legacy forwarding and rollback instructions. pnpm ok, pnpm preflight and actionlint passed locally. No release or deprecation was performed.
<!-- SECTION:FINAL_SUMMARY:END -->
