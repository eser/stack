---
id: TASK-401
title: 'test: order the tests that wait or time by a synchronization point'
status: Done
assignee: []
created_date: '2026-11-16 00:10'
updated_date: '2026-11-19 08:54'
labels:
  - test
  - ci
milestone: m-2
dependencies: []
priority: medium
ordinal: 404000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A test that sleeps before it checks, or that compares a wall-clock duration with a bound, passes or fails by how busy the machine is. Main runs of 5.0.0 failed twice that way: the reactor timing test (TASK-385, replaced by an instance count in pkg/@eserstack/ajan/wasm/loader-reactor.test.ts) and `a reader that stops after one step stops the Go run`, whose sleep hid a function stream that ran ahead of its reader (TASK-396, TASK-397). The repository has more of both.

Narrow wall-clock bounds, the first to change:
- pkg/@eserstack/kit/recipes/processor.test.ts:70, under 1 s
- pkg/@eserstack/agents/guards/git.test.ts:169, under 1 s
- pkg/@eserstack/bundler/css/fonts.test.ts:156, under 1 s
- pkg/@eserstack/ajan/ffi/workers.ffi.test.ts:217, 8 calls under 3 s
- pkg/@eserstack/functions/resources.test.ts:434, at least 100 ms
- pkg/@eserstack/testing/temp-dir.test.ts:70, at least 45 ms
- pkg/ajan/functionsfx/combinators_test.go:376, at least 25 ms

Wide upper bounds that catch a hang (5 s to 30 s, for example pkg/ajan/acpfx/spawn_test.go:307, pkg/ajan/kitfx/applier_test.go:98 and :191, pkg/ajan/workflowfx/workflowfx_phase_c_test.go:139) are a limit on how long to wait, not the assertion itself, and can stay where nothing else bounds the wait.

Tests that order by sleeping. Go, `time.Sleep` in: cmd/noskills/run_binary_test.go, pkg/@eserstack/ajan/bridge_handle_safety_test.go, pkg/ajan/acpfx/jsonrpc_test.go, pkg/ajan/acpfx/loopback_test.go, pkg/ajan/acpfx/shim/shim_test.go, pkg/ajan/aifx/stream_cancel_test.go, pkg/ajan/functionsfx/combinators_test.go, pkg/ajan/httpclient/httpclient_coverage_test.go, pkg/ajan/httpfx/middlewares/rate_limit_middleware_test.go, pkg/ajan/muxfx/frontend_test.go, pkg/ajan/muxfx/leak_test.go, pkg/ajan/noskillsserverfx/dashboard_screen_corpus_test.go, pkg/ajan/noskillsserverfx/dashboard_ws_test.go, pkg/ajan/noskillsserverfx/mux_remote_test.go, pkg/ajan/noskillsserverfx/server_test.go, pkg/ajan/noskillsserverfx/worker_mux_test.go, pkg/ajan/noskillsserverfx/wt_attach_ledger_lines_test.go, pkg/ajan/processfx/process_concurrency_test.go, pkg/ajan/shellfx/exec/exec_test.go, pkg/ajan/shellfx/exec/stream_test.go, pkg/ajan/shellfx/tui/tui_close_test.go, pkg/ajan/shellfx/tui/tui_test.go, pkg/ajan/workerfx/runner_test.go. TypeScript, `setTimeout(resolve, ...)` in: pkg/@eserstack/ajan/ffi/workers.ffi.test.ts, pkg/@eserstack/ajan/wasm/node-reactor-http.test.ts, pkg/@eserstack/functions/resources.test.ts, pkg/@eserstack/kit/recipes/tar.test.ts, pkg/@eserstack/laroux-react/client.test.ts, pkg/@eserstack/laroux-react/runtime/image/fallback.test.ts, pkg/@eserstack/laroux-server/adapters/react/rsc-flight-renderer.test.ts, pkg/@eserstack/logging/logger.test.ts, pkg/@eserstack/noskills-client/attach.test.ts, pkg/@eserstack/noskills-web/browser-scripts.test.ts, pkg/@eserstack/standards/cross-runtime/adapters/server-websocket.test.ts, pkg/@eserstack/standards/cross-runtime/adapters/web-streams.test.ts, pkg/@eserstack/streams/sinks/process-stream.test.ts, pkg/@eserstack/streams/streams.test.ts, pkg/@eserstack/testing/fake-server.test.ts. Some of these sleeps are the subject of the test (a timer, a rate limit, a delay the code under test makes), which a fake clock or an injected timer serves better than a real wait; others wait for a goroutine or a callback, which a channel, a FIFO, a promise or the end of a close orders exactly.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 No test asserts a wall-clock duration against a bound below 5 s; what such a bound stood for is checked by a count, an order or an injected clock
- [x] #2 Every test listed above that sleeps to let another goroutine, callback or process act waits on that act itself (a channel, FIFO, promise, WaitGroup or a close that waits)
- [x] #3 A test whose subject is time (timers, rate limits, backoff, timeouts) runs on an injected or fake clock where the code under test takes one, and the task notes list the ones where it does not and why
- [x] #4 The changed Go tests pass 50 runs with -race and -count=50, and the changed TypeScript tests pass 20 runs in a row
- [x] #5 pnpm ok passes
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-11-19 (four delegated agents on disjoint files, reviewed here; test files only, no production change):
- Go: the sleeps in acpfx, aifx, functionsfx, httpclient, httpfx/middlewares, processfx, muxfx, noskillsserverfx, shellfx, cmd/noskills and the bridge now wait on the act itself (channels closed by the handler or reader, FIFOs written by the fake process, broadcasts after the ledger append, runtime.Stack showing the reader parked in IO wait where nothing else signals it) or run in testing/synctest bubbles (aifx stream cancel, functionsfx retry and timeout, httpclient circuit breaker, processfx shutdown, response time middleware), which assert exact fake durations. processfx tests build Process directly, since New's signal.Notify cannot run in a bubble.
- TypeScript: waits in ajan (ffi workers, wasm reactor http and its fixture), functions, kit, logging, streams, standards adapters, testing, mux, laroux-react, laroux-server, noskills-client, noskills-web, noskills dashboard, posts, shell/tui and bundler now await promises resolved by the event; retry, backoff, withTimeout and delay run under a stand-in setTimeout that records the requested delays; the fonts ReDoS test counts the characters the scan reads; the kit processor test grew its input so the old quadratic scan would take minutes and keeps a hang-only bound.
- AC #4: every changed Go test passed go test -race -count=50, and each changed package passed once in full with -race; every changed TS file passed 20 runs in a row, with the four groups loading the machine at the same time. In the noskillsserverfx stress, TestForkOfAForkReplaysItsWholeAncestry (unchanged) failed twice from freeUDPPort's close-then-rebind race (address already in use) and a dial timeout; alone it passed 50 runs.
- AC #3, code that takes no clock (timing left, bounds 5 s or more or order only): functions resources.retry, retryWithBackoff, withTimeout and testing delay (global setTimeout; tests stand in for it), muxfx.NewScheduler (TestSchedulerCoalesces), the dashboard mux (TestASlowBrowserGetsTheLatestScreenInsteadOfAQueue; the mux worker already takes a clock), shellfx/tui closeWaitTimeout, acpfx serveDrainTimeout, noskills-client AbortSignal.timeout, posts callback-server timeouts, the shell spinner interval. @eserstack/test-kit exposes no mock timers.
- AC #1 still open, two bounds below 5 s left: cmd/noskills/startup_bench_test.go TestHookStartupBudget (median hook run under 50 ms, the TASK-257 performance budget) and standards/cross-runtime/adapters/node-http.test.ts (~554) racing server.finished against 4 s to tell the 20 ms shutdownTimeoutMs from the fixed 5 s CLOSE_TIMEOUT_MS, which callers cannot set. Both need an owner decision or a production change.
- Gate: pnpm ok passed after //nolint:gosec G304 notes on the test FIFOs.

2026-11-19, AC #1 closed with the owner's decisions:
- cmd/noskills/startup_bench_test.go TestHookStartupBudget stays as it is: it is the TASK-257 performance budget (median hook run under 50 ms), and the owner keeps it as the one exception to the 5 s rule.
- standards: runtime.http.serve takes webSocketCloseTimeoutMs (default 5000, as the old CLOSE_TIMEOUT_MS; whole number, 0 or more; README table and Stopping paragraph). node-http.test.ts no longer races server.finished against 4 s: with the close wait at NEVER_MS only shutdownTimeoutMs can end the server, and a new test sets shutdownTimeoutMs to NEVER_MS so only webSocketCloseTimeoutMs can (the 30 s TEST_LIMITS catches a hang). The timeout-validation test covers the new option. The file passed 20, 60 and 4x15 parallel runs; one earlier sequential run failed once (run 3 of 20) without a captured log and did not come back in the 140 runs after.
- Follow-up opened as a task: freeUDPPort's close-then-rebind race in noskillsserverfx tests.
<!-- SECTION:NOTES:END -->
