# 🧱 [eser/core/primitives](./)

> **eserstack Foundation** —
> [eser/stack on GitHub](https://github.com/eser/stack) **Install:**
> `pnpm add eser`

The type foundation for the eserstack FP ecosystem.

[Calendars and graph scheduling](#calendars-and-graph-scheduling)

## Vision

`eser/core/primitives` defines the `Result` and `Option` types that the rest of
the ecosystem passes around, the functions that create, inspect and combine
them, and runtime type guards and type-level helpers. Every other package in the
ecosystem builds on these primitives.

## Design Philosophy

- **Types describe shapes.** `Result<T, E>`, `Option<T>`, `Ok<T>`, `Fail<E>`,
  `Some<T>`, `None` — discriminated unions with a `_tag` field.
- **Constructors create values.** `ok()`, `fail()`, `some()`, `none` — minimal
  factory functions.
- **Type guards narrow them.** `isOk()`, `isFail()`, `isSome()`, `isNone()` —
  predicate functions for type narrowing.
- **Combinators live next to their type.** `primitives.results` also exports
  `map`, `flatMap`, `mapError`, `match`, `getOrElse`, `tryCatch`, `all`, `any`
  and `tap`, and `primitives.options` exports `map`, `flatMap`, `filter`,
  `match`, `orElse`, `zip` and `toResult`. Each takes the result or option as
  its first argument; to chain them in `fp.pipe`, wrap each call in an arrow
  function, as in `(result) => primitives.results.map(result, double)`.
- **General utilities live elsewhere.** Functions over arrays, objects and other
  functions (`pipe`, `flow`, `groupBy`, `deepMerge` and the rest) are in
  [`eser/core/fp`](../fp/), and multi-step workflows are in
  [`eser/core/functions`](../functions/).

## How It Fits

```text
eser/core/primitives  →  eser/core/fp  →  eser/core/functions
   (this package)     (array, object   (higher-level
    types,             and function     compositions)
    constructors,      utilities)
    combinators)
```

- **vs `eser/core/fp`**: Primitives defines `Result<T, E>` and the `map`,
  `flatMap` and `match` that work on it; fp gives you `pipe` and `flow`, which
  chain one-argument functions such as those calls wrapped in arrow functions,
  plus utilities for arrays and objects.
- **vs `eser/core/functions`**: Primitives defines the data types — functions
  provides multi-step workflows (`run()`, `collect()`, `Task`) that orchestrate
  them.

## Quick Start

```typescript
import * as primitives from "eser/core/primitives";

// Result — explicit error handling
const divide = (
  a: number,
  b: number,
): primitives.results.Result<number, string> =>
  b === 0
    ? primitives.results.fail("Division by zero")
    : primitives.results.ok(a / b);

const result = divide(10, 2);
if (primitives.results.isOk(result)) {
  console.log(result.value); // 5
}

// Option — nullable value handling
const find = (id: string): primitives.options.Option<string> =>
  id === "1" ? primitives.options.some("Alice") : primitives.options.none;

const user = find("1");
if (primitives.options.isSome(user)) {
  console.log(user.value); // "Alice"
}
```

### Combinators

Each combinator takes the result or option as its first argument. A failure or a
missing value passes through `map` and `flatMap` untouched, and `match` or
`getOrElse` turns the outcome into a plain value:

```typescript
import * as primitives from "eser/core/primitives";

const parsed = primitives.results.tryCatch(() => JSON.parse('{"port":8080}'));
const port = primitives.results.map(parsed, (config) => Number(config.port));
const message = primitives.results.match(port, {
  ok: (value) => `listening on ${value}`,
  fail: (error) => `bad config: ${String(error)}`,
});
// "listening on 8080"

const nicknames = new Map([["ada", "Countess"]]);
const label = primitives.options.getOrElse(
  primitives.options.map(
    primitives.options.fromNullable(nicknames.get("grace")),
    (value) => value.toUpperCase(),
  ),
  "ANONYMOUS",
);
// "ANONYMOUS"
```

### Generator Protocol (Do-Notation)

`Result` values implement the iterator protocol, enabling `yield*` unwrapping in
generator-based composition (see `eser/core/functions`):

```typescript
import * as primitives from "eser/core/primitives";
import * as functions from "eser/core/functions";

const result = await functions.run(async function* () {
  const a = yield* primitives.results.ok(5); // unwraps to 5
  const b = yield* primitives.results.ok(10); // unwraps to 10
  return a + b; // 15
});
// result: ok(15)
```

## Exports

Each module is a namespace on the package root (`primitives.results`,
`primitives.options` and so on) and is also published under its own sub-path.

| Namespace               | Sub-path                           | Contents                                                                                                                                                                                                                                                                                                                         |
| ----------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `primitives.results`    | `eser/core/primitives/results`     | `Result<T,E>`, `Ok<T>`, `Fail<E>`, `ok()`, `fail()`, `isOk()`, `isFail()`; combinators `map`, `flatMap`, `flatMapW`, `mapError`, `flatMapError`, `flatMapErrorW`, `match`, `tap`, `tapError`; `getOrElse`, `getOrThrow`, `getOrNull`, `getOrUndefined`; `all`, `any`; `tryCatch`, `tryCatchAsync`, `fromPromise`, `toPromise`    |
| `primitives.options`    | `eser/core/primitives/options`     | `Option<T>`, `Some<T>`, `None`, `some()`, `none`, `isSome()`, `isNone()`, `fromNullable()`, `fromFalsy()`; combinators `map`, `flatMap`, `filter`, `match`, `orElse`, `tap`, `tapNone`, `zip`, `zipWith`, `contains`, `exists`; `getOrElse`, `getOrThrow`, `getOrNull`, `getOrUndefined`; `all`, `any`; `toResult`, `fromResult` |
| `primitives.functions`  | `eser/core/primitives/functions`   | Generic function and class type definitions                                                                                                                                                                                                                                                                                      |
| `primitives.promises`   | `eser/core/primitives/promises`    | `Promisable<T>` and promise utility types                                                                                                                                                                                                                                                                                        |
| `primitives.typeGuards` | `eser/core/primitives/type-guards` | Runtime type guards (`isString`, `isNumber`, `isDefined`, etc.)                                                                                                                                                                                                                                                                  |
| `primitives.typeSlices` | `eser/core/primitives/type-slices` | Tuple utility types (`First`, `Last`, `ArgList`, etc.)                                                                                                                                                                                                                                                                           |

---

🔗 For further details, visit the
[eserstack repository](https://github.com/eser/stack).

## Calendars and graph scheduling

Run the [schedule example](../../../docs/examples/typescript/planning.ts) to calculate
available minutes and the critical chain. Use one unit throughout a graph.
Convert local dates to capacity separately.

### Find the next occurrence

Pass a five-field cron expression, `afterMs` and an adapter to `next` from
`eser/core/calendar`. The result is an epoch millisecond value or null.
`minimumMs` sets a minimum separation. Use `nextUTC` for UTC without Temporal.
Named IANA zones need Temporal on the host. A missing local minute is skipped
and a repeated minute selects the first occurrence. Handle `CalendarError`
and abort before a call when the result is no longer needed.

### Count capacity

`workingTime` accepts inclusive civil dates and Sunday-first shifts. A shift
includes its start minute and excludes its end. Overlaps count once. Exclude
an entire day with `{ start: 0, end: 1440 }`. The answer uses scheduled
wall-clock minutes even on a DST transition. `capacityPlan` tests allocations
against an additive, nonnegative capacity function. Its headroom is the
maximum total amount for the selected allocation. The limit is 512 allocations.

### Read a schedule

`schedule` in `eser/core/graphs` accepts unique IDs and nonnegative durations.
An FS edge constrains the successor start relative to the predecessor finish.
SS relates starts, FF relates finishes and SF constrains the successor finish
relative to the predecessor start. Lag uses the same units as duration.

Read `slack` and `critical` before resource leveling. `leveledStart` serializes
jobs with the same resource in FIFO topological order. This heuristic may
leave idle periods. Use `variance` to compare starts and finishes by ID.
Cycles, unknown endpoints and invalid bounds raise RangeError. See
[limits and examples](../../../docs/planning-and-transfers.md).

### Set a retry budget

Call `retryDelay` from `eser/core/resilience` with `index` starting at 1.
With `initialMs: 100`, `capMs: 250` and `retries: 3`, the delays are
100, 200 and 250 milliseconds. Index 4 returns null. Zero or omitted retries
allow unlimited retries. An invalid request can throw `RetryError`.
The caller performs the wait. An optional AbortSignal is checked before
dispatch and cannot interrupt a running synchronous call. For network
responses use [HTTP classification](../httpclient/README.md#retry-a-replayable-request).
