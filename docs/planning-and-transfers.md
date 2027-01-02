# Planning, transfer and HTTP APIs

Use this guide when integrating the source build of Eser into your application.
All TypeScript examples use the single `eser` package. Go package names below
are relative to `github.com/eser/stack/pkg/ajan`.

## Count work and schedule dependencies

Pass local dates in YYYY-MM-DD format. Convert instants into your time zone
before calling `workingTime`. Each week starts on Sunday. Shifts use local
minutes and exclude the end minute. A full closure spans 0 through 1440.
Overlapping shifts or exclusions count once. DST changes do not change the
number of scheduled wall-clock minutes.

The following Monday has 450 available minutes after the break.

```ts
import * as calendar from "eser/core/calendar";
import * as graphs from "eser/core/graphs";

const available = calendar.workingTime({
  from: "2027-01-04",
  to: "2027-01-04",
  week: [[], [{ start: 540, end: 1020 }], [], [], [], [], []],
  exclusions: { "2027-01-04": [{ start: 720, end: 750 }] },
});

const plan = graphs.schedule({
  nodes: [
    { id: "compile", duration: 20 },
    { id: "test", duration: 30 },
  ],
  edges: [{ from: "compile", to: "test", kind: "FS", lag: 5 }],
});
```

Use consistent units for durations and lag. FS, SS, FF and SF relate a source
finish or start to a target finish or start. The example finishes at 55.
Read `critical` and `slack` for dependency timing. Read `leveledStart` for a
FIFO allocation with one concurrent task per named resource. This heuristic
does not guarantee the shortest schedule. Use `graphs.variance` to compare
starts and finishes by ID. Use `calendar.capacityPlan` with additive capacity
over half-open windows to check overload and the maximum total amount for
one selected allocation.

The offline implementations accept an optional second argument. Pass
`ajan.availabilityAdapter(lib)` or `ajan.scheduleAdapter(lib)` from
`eser/ajan` for a caller-owned native or WASM library. The bindings accept
up to 4 MiB of JSON. Go callers can use `workerfx.WorkingTime` and
`graphfx.Schedule` directly. The date range covers at most 3,660 days and
the graph accepts up to 10,000 nodes and 100,000 edges.

## Resume a transfer

Use `multipart.planParts` from `eser/core/streams` or `streamfx.PlanParts`
for one-based parts with exclusive byte ends. Use `multipart.resumeUpload`
with an immutable source version. Scope the held receipts to that version,
sign each attempt, and persist each receipt by part number. The caller
supplies cancellation, backoff and a reader. Pick part size and concurrency
together because each active worker buffers one part. Completion may request
two repairs. A retry obtains a fresh destination URL.

Use `workQueue` with one owner per persistent store. Call `run` to save new
jobs before executing them and `resume` to load pending work. Abort the signal
to pause cooperative workers. A crash during a checkpoint can replay a job.
Use the job ID as an idempotency key. A storage error rejects the operation.

## Integrate application policies

- Use `projection.reconcile` from `eser/core/events` to compare unique keys.
  Let `canRemove` limit deletions to the observed window. Feed ordered changes
  to `projection.replay`. Pass a value comparator to `projection.drift` for
  nested data. Erasure applies to named top-level fields.
- Use `reactor` from `eser/core/functions` to sample both clocks once per event.
  Your shell owns the state. Pass effects to `runEffects` for sequential
  execution or supply your own executor.
- Use `requestWithPolicy` from `eser/core/httpclient` or
  `httpclient.ResponsePolicy.DoClassified` for replayable requests. Supply a
  fresh request per attempt. Treat the bounded response preview as incomplete.
  Transport errors propagate to the caller.
- Use `assets.assetResponse` from `eser/core/http` for encoding selection and
  conditional requests. Laroux reads adjacent .br and .gz files when present.
  Use `reports.collectReports` with an admission callback and a structured
  sink for browser violations. Bound request bodies before buffering them.
- In Go, `httpfx.ParseJSONBodyStrict[T]` applies server and caller limits.
  `httpfx.BatchPolicy.Decide` loads scoped facts once and denies missing keys.
  `httpfx.TelemetryHandler` accepts POST bodies and rejects excess load.
  Configure server timeouts and inject a trusted sink that respects cancellation.
