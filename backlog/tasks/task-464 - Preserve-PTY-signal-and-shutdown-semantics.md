---
id: TASK-464
title: Preserve PTY signal and shutdown semantics
status: Done
assignee: []
created_date: '2027-01-02T13:04:38Z'
updated_date: '2027-01-02T13:21:49Z'
labels:
  - infrastructure
  - shellfx
  - P1
milestone: m-13
dependencies: []
priority: medium
ordinal: 467000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Make signal handling explicit in pkg/ajan/shellfx/pty and keep terminal framing in the caller.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Support hangup on Unix, define unsupported signals on each backend and test resize, EOF and output drain.
- [x] #2 Exercise child shutdown and repeated close without blocked readers on supported platforms.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Unix PTYs support SIGHUP. Unsupported signals return ErrSignal in Go. The script fallback ignores unsupported names. Tested hangup, shutdown, resize and drain on macOS. Cross-compiled the Windows adapter.
<!-- SECTION:FINAL_SUMMARY:END -->
