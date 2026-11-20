---
id: TASK-407
title: 'noskills-client: type the mux frames the Go server sends'
status: Done
assignee: []
created_date: '2026-11-19 21:54'
updated_date: '2026-11-20 14:31'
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
- [x] #1 MuxServerFrame and MuxFrontendFrame match the messages of pkg/ajan/muxfx/protocol.go
- [x] #2 A test decodes a recorded screen frame from the Go server into the type
- [x] #3 pnpm ok passes
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
#1 mux-protocol.ts types the screen frame (ScreenUpdate with its cursor, style table, links, run and line arrays, history) instead of the output frame, the key, paste, mouse and focus frontend frames with their inputs and modifiers, the attach capabilities, and the six Chrome fields the server always writes. MuxCommand's doc lists the seven frontend frames.
#2 TestScreenMessageFixture (pkg/ajan/muxfx) writes the screen message the server builds for a pane with colours, a hyperlink, a wide character, a wrapped line and history to testdata/screen_message.json and fails when the encoder changes; -update-screen-message rewrites it. mux-protocol.test.ts reads that file, checks every field against tables that must list exactly each type's keys (satisfies Record<keyof T, string>), and decodes the rows, history, styles and link. The muxfx README says where the TypeScript types live and how to rewrite the fixture.
<!-- SECTION:NOTES:END -->
