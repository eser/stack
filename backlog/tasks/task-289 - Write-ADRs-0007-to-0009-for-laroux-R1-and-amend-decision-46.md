---
id: TASK-289
title: 'Write ADRs 0007 to 0009 for laroux R1 and amend decision-46'
status: In Progress
assignee: []
created_date: '2026-10-24 01:30'
updated_date: '2026-11-21 11:05'
labels:
  - laroux
  - docs
  - adr
  - track-l
milestone: m-7
dependencies:
  - TASK-282
  - TASK-283
  - TASK-284
  - TASK-285
  - TASK-286
  - TASK-287
  - TASK-288
priority: high
ordinal: 289000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
After the spikes, record the architecture as ADRs in docs/adr (0005 is the Deno exit, TASK-174; 0006 is the terminal emulation of track T, so the laroux records are 0007 to 0009):
- 0007: the platform. Three packages (decision-46) with the amended subpath list from doc-3 section 2 and react-dom as a peer; the rolldown environment host; fully bundled server graphs; the output contract (dist/client, dist/server/index.js and entry.js); Node and Workers targets (decision-52); no Vite or webpack requirement (decision-48).
- 0008: the RSC runtime and server functions. rsdw and plugin-rsc's transforms as dependencies or the vendoring result from L-S1; ids, keyring and sealing (doc-3 section 6); the guard tables after SA14; the v1 envelope; route binding after SA13; the host port; the skew policy. Mark docs/adr/0003-ssr-react-key-handling-strategy.md Superseded.
- 0009: islands, server islands and prerendering. The single-root gate, code deferral, zero-JS detection, Defer modes and tokens, the props codec, prerender and partial prerender.

Amend decision-46 with the subpath list and the react-dom peer (doc-3 section 2). decision-50 and decision-52 already carry their 2026-10-24 notes. Rules: architecture-guidelines (ADRs), documentation-conventions.

Plan key: L0. Effort: medium.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 docs/adr/0007, 0008 and 0009 exist with status Accepted after the owner reads them, each citing the spike results it relies on
- [x] #2 docs/adr/0003 is marked Superseded by 0008
- [x] #3 decision-46 has an Amended section with the subpath list and the react-dom peer
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Numbering: docs/adr/0006 is the terminal emulation ADR (track T) and ADR 0010 already reserved 0007 to 0009 for this task, so the laroux records are 0007 (platform), 0008 (RSC runtime and server functions) and 0009 (islands, server islands and prerendering); the title, m-7, doc-1, doc-2 and doc-3 section 26 now name those numbers.
#1 docs/adr/0007-laroux-r1-platform.md, 0008-laroux-r1-rsc-runtime-and-server-functions.md and 0009-laroux-r1-islands-server-islands-and-prerendering.md are written with status Proposed (2026-11-21) and cite the L-S1 to L-S7 results each decision rests on. 0008 records the guard table as provisional until Firefox SA14 is recorded (TASK-283). Open until the owner reads them and they become Accepted.
#2 docs/adr/0003 is Superseded by ADR 0008 (the task named 0007, which is now the platform record).
#3 decision-46 has a 2026-11-21 entry under Amended with both peers, the plain Flight dependencies and the app-facing and framework-internal subpath lists from doc-3 section 2; doc-3 section 2 points to it.
<!-- SECTION:NOTES:END -->
