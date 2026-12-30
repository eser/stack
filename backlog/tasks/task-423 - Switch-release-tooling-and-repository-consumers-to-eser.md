---
id: TASK-423
title: Switch release tooling and repository consumers to eser
status: To Do
assignee: []
created_date: '2026-12-30T19:08:33Z'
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
- [ ] #1 pnpm ok and pnpm preflight pass with one publish target and no platform npm writes. CI retains OIDC, provenance and release resume support.
- [ ] #2 Document pre-publish rollback, post-publish correction and legacy name retention. Leave publication and deprecation to the owner.
<!-- AC:END -->
