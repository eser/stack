---
id: TASK-407
title: 'noskills-client: type the mux frames the Go server sends'
status: To Do
assignee: []
created_date: '2026-11-19 21:54'
labels:
  - typescript
  - noskills
dependencies: []
priority: low
ordinal: 410000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
pkg/@eserstack/noskills-client/mux-protocol.ts keeps the frame types of the deleted @eserstack/mux: server frames scene, output and exit; frontend frames attach, action and resize. pkg/ajan/muxfx/protocol.go sends scene, screen and exit, and takes key, paste, mouse and focus too, so MuxFrameEvent.frame is typed with an output frame the server never sends and without the screen frame it does send.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 MuxServerFrame and MuxFrontendFrame match the messages of pkg/ajan/muxfx/protocol.go
- [ ] #2 A test decodes a recorded screen frame from the Go server into the type
- [ ] #3 pnpm ok passes
<!-- AC:END -->
