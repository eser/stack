# Plan work across calendars and dependencies

Run the [schedule example](../examples/typescript/planning.ts) to calculate
available minutes and the critical chain. Use one unit throughout a graph.
Convert local dates to capacity separately.

## Find the next occurrence

Pass a five-field cron expression, `afterMs` and an adapter to `next` from
`eser/core/calendar`. The result is an epoch millisecond value or null.
`minimumMs` sets a minimum separation. Use `nextUTC` for UTC without Temporal.
Named IANA zones need Temporal on the host. A missing local minute is skipped
and a repeated minute selects the first occurrence. Handle `CalendarError`
and abort before a call when the result is no longer needed.

## Count capacity

`workingTime` accepts inclusive civil dates and Sunday-first shifts. A shift
includes its start minute and excludes its end. Overlaps count once. Exclude
an entire day with `{ start: 0, end: 1440 }`. The answer uses scheduled
wall-clock minutes even on a DST transition. `capacityPlan` tests allocations
against an additive, nonnegative capacity function. Its headroom is the
maximum total amount for the selected allocation. The limit is 512 allocations.

## Read a schedule

`schedule` in `eser/core/graphs` accepts unique IDs and nonnegative durations.
An FS edge constrains the successor start relative to the predecessor finish.
SS relates starts, FF relates finishes and SF constrains the successor finish
relative to the predecessor start. Lag uses the same units as duration.

Read `slack` and `critical` before resource leveling. `leveledStart` serializes
jobs with the same resource in FIFO topological order. This heuristic may
leave idle periods. Use `variance` to compare starts and finishes by ID.
Cycles, unknown endpoints and invalid bounds raise RangeError. See
[limits and examples](../planning-and-transfers.md).
