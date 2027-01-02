---
id: TASK-462
title: Support bounded circuit probes and retry schedules
status: Done
assignee: []
created_date: '2027-01-02T13:04:37Z'
updated_date: '2027-01-02T13:21:48Z'
labels:
  - infrastructure
  - resilience
  - P1
milestone: m-13
dependencies: []
priority: medium
ordinal: 465000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Extend pkg/ajan/httpclient/resilience with optional half-open limits and injectable time.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Test simultaneous probe attempts, cooldown, recovery and reopening. Preserve current defaults.
- [x] #2 Expose capped duration-based schedules with explicit jitter and attempt numbering. Test fixed and indefinite retry policies.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added resilience.NewProbeCircuit and DelaySchedule. Tests cover a simultaneous probe burst, cooldown, stale completions, recovery, finite and unlimited schedules and injected jitter.
<!-- SECTION:FINAL_SUMMARY:END -->
