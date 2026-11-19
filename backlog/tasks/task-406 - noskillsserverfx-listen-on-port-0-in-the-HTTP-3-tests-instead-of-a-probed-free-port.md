---
id: TASK-406
title: >-
  noskillsserverfx: listen on port 0 in the HTTP/3 tests instead of a probed
  free port
status: To Do
assignee: []
created_date: '2026-11-19 08:54'
labels:
  - go
  - test
dependencies: []
priority: medium
ordinal: 409000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
freeUDPPort (pkg/ajan/noskillsserverfx/server_test.go, also used by wt_attach_test.go) binds a UDP port, closes it and hands the number to the server, which binds it again later. Another process or test can take the port in between: during the TASK-401 stress run TestForkOfAForkReplaysItsWholeAncestry failed with 'bind: address already in use'.

Let the HTTP/3 service and the server report the address they bound, so the tests listen on 127.0.0.1:0 and read the port back, and remove freeUDPPort.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 HTTP3Service and Server expose the bound UDP address after Start
- [ ] #2 No test probes a free port and binds it later; freeUDPPort is gone
- [ ] #3 The noskillsserverfx tests that start a server pass go test -race -count=50
- [ ] #4 pnpm ok passes
<!-- AC:END -->
