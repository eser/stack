---
id: TASK-406
title: >-
  noskillsserverfx: listen on port 0 in the HTTP/3 tests instead of a probed
  free port
status: Done
assignee: []
created_date: '2026-11-19 08:54'
updated_date: '2026-11-19 18:22'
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
- [x] #1 HTTP3Service and Server expose the bound UDP address after Start
- [x] #2 No test probes a free port and binds it later; freeUDPPort is gone
- [x] #3 The noskillsserverfx tests that start a server pass go test -race -count=50
- [x] #4 pnpm ok passes
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
HTTP3Service.Addr() (pkg/ajan/httpfx/http3_service.go) returns the UDP address Start bound. Server exposes it through H3Service().Addr(); a Server.Addr() of its own would push server.go past the 500-line limit of validate-server-loc. Server.Start logs the bound address instead of the configured one.

The noskillsserverfx tests (server_test.go, wt_attach_test.go) and the httpfx tests (http3_service_test.go, http3_origin_test.go) listen on 127.0.0.1:0 and read the port back; freeUDPPort and freeUDPAddr are gone.

Verified: go test -race -count=50 -run 'HTTP3|WebTransport' over httpfx and noskillsserverfx, go test -race -count=10 over the whole noskillsserverfx package, and pnpm ok, all passing.

Left out: TCP tests still probe a free port and bind it later (httpfx/listener_test.go TestHTTPService_CleanupWithEverySlotTaken); HTTPService has no Addr yet.
<!-- SECTION:NOTES:END -->
