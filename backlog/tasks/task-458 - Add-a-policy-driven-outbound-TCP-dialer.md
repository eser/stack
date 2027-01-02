---
id: TASK-458
title: Add a policy-driven outbound TCP dialer
status: Done
assignee: []
created_date: '2027-01-02T13:04:36Z'
updated_date: '2027-01-02T13:21:48Z'
labels:
  - infrastructure
  - netlib
  - P0
milestone: m-13
dependencies: []
priority: high
ordinal: 461000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Allow callers to provide an address policy, resolver and dialer for outbound services.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Check every resolved address before connecting and use the checked addresses under a shared context deadline.
- [x] #2 Test mixed answers, IPv4 and IPv6, cancellation, unsupported networks and explicit policy overrides using fakes.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added netlib.TCPDialer. It checks all DNS answers before connecting to literal addresses. Fake lookup and connection tests cover both families and cancellation.
<!-- SECTION:FINAL_SUMMARY:END -->
