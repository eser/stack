---
id: TASK-286
title: 'Spike L-S5: dev server runner, DevEngine HMR and Fast Refresh'
status: Done
assignee: []
created_date: '2026-10-24 01:30'
updated_date: '2026-11-21 02:36'
labels:
  - laroux
  - spike
  - track-l
milestone: m-7
dependencies:
  - TASK-189
priority: high
ordinal: 286000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
doc-3 section 22, spikes S6, S7, SA8 and S-I9 (decision-51: HMR and Fast Refresh ship in R1).
- S6: 200 scripted edits on the L-S1 app with a worker swap, moduleRunnerTransform with an in-house evaluator, and import(?v=). Measure RSS and heap, p50 and p95 edit-to-response latency, and singleton correctness. Check request and response body transfer, abort propagation, backpressure and SSE cutoff across the worker MessagePort.
- S7: rolldown's DevEngine standalone behind laroux's own HTTP server and WebSocket, a DevRuntime with import.meta.hot (accept, dispose, data, invalidate, prune, on, send), Fast Refresh both in the RSC pre-transform and through transform.jsx.refresh, state kept across an edit.
- SA8: action HMR with flags changes (stub re-emit), named and anonymous inline actions, proxy.ts hooks and middleware.
- S-I9: an edit under a dehydrated island, the dev hold policy for module URLs, island edit state, Defer refetch, directive-change invalidation, token validity across rebuilds.

Run everything in the scratchpad on the pinned Node 26 minor; nothing lands in the repo. Record the results in this task's notes and update doc-3 where they change the design. Gates: TASK-311.

Plan key: L-S5. Effort: medium.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 S6 records the measurements and picks the server runner
- [x] #2 S7 shows state kept across a client component edit with DevEngine, or records why the decision-51 fallback is needed
- [x] #3 SA8 and S-I9 results are recorded with the scripted edit list
- [x] #4 doc-3 is updated where a result changes the design, and every gated task names the result it depends on
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Setup: Node 26.12.0 and the pinned 26.13.1, pnpm 12.18.0, rolldown 1.2.14 (DevEngine from rolldown/experimental, DevRuntime from rolldown/experimental/runtime), react, react-dom and react-server-dom-webpack 19.3.1, react-refresh 0.18.0, ws 8.23.0, Playwright 1.65.1 with Chromium and WebKit; Firefox not run (it does not start on this macOS). App: the L-S1 routes / and /about on the L-S4 framework, with a proxy.ts and a middleware.ts on /about, a fetch-mode Defer, a module that exercises import.meta.hot, a client module without a directive and a server component the directive test turns into a client one. The dev server is laroux's own node:http server and a ws WebSocket in front of the DevEngine (client graph) and a server runner that rebuilds scan, ssr and rsc in process on every edit. Nothing landed in the repo.
#1 S6, 200 scripted edits per runner cycling page.tsx (server component), counter.tsx ("use client"), shared.ts ("use server", read by a server component), lib/dyn.ts and layout.tsx; latency from the write to the first HTTP response that shows the edit, polled every 5 ms.
#1 Worker swap: p50 276 ms, p95 309 ms on Node 26.12.0 (26.13.1: 271 and 303): our watcher 10 ms, rebuild and swap 162 ms (build 135, worker start 11), first response on the fresh worker 108 ms. Each worker's heap stayed at 14 MB and all 202 old workers were terminated; one React per graph and generation; module-level state (lib/store.ts) reset every generation.
#1 import(?v=): with the request store's single-instance check on, the second generation threw "loaded twice" and the dev server died; with it skipped, p50 379 ms, p95 571 ms, heap 19.5 MB to 1489 MB and RSS 290 MB to 3846 MB after 200 edits, and React was evaluated 11 times. Chunks must be content-addressed: ?v= only reaches the entry, never its relative imports.
#1 ModuleRunner (moduleRunnerTransform on every output chunk and an in-house evaluator that keeps chunks whose content hash is unchanged): with the check on, the second generation failed and generation 1's lazy imports then resolved against generation 2's chunks (ERR_MODULE_NOT_FOUND); with it skipped, p50 367 ms, p95 517 ms, heap 23.6 MB to 1084 MB, RSS 300 MB to 3810 MB, 2067 chunk evaluations and 11 kept. Old generations stay reachable in process, so neither in-process runner frees them.
#1 Memory split: 200 worker spawns and terminations alone moved RSS from 153 MB to 159 MB; 200 in-process server builds alone moved it from 151 MB to 1236 MB (600 builds: 1959 MB, no plateau; heap +0.1 MB per build), and neither freeExternalMemory on the outputs nor replacing a build thread every 50 builds gave it back. That is the main process RSS growth of every runner (worker: 310 MB to 1559 MB), so the dev server builds in a child process it replaces.
#1 Across the worker port (Node 26.12.0 and 26.13.1): an 8 MiB request body's SHA-256 matched (29 ms); a 32 MiB response at 1.8 GB/s (in process 2.0 GB/s); a client that read 1 MiB of 64 MiB and stopped left the worker's stream pulled to 3.1 to 3.8 MiB (four 64 KiB credits plus socket buffers), cancelled on abort; request.signal aborted and the stream was cancelled 0 to 3 ms after the client left; a 600 ms request started before a swap finished on the old generation; an SSE stream was cut 3 to 4 ms after the swap and the reconnect got the new generation. In process the SSE stream never ended and kept emitting the old generation.
#1 Pick: the worker swap with drain, event streams cut at the swap, a 5 s drain limit and terminate. The ModuleRunner and import(?v=) are dropped.
#2 S7: DevEngine standalone with devMode { lazy: false, implement: "", skipCommonRuntimeInjection: true }, watch.skipWrite, registerClient, notifyPayloadDelivered from a payloadDelivered line appended to each patch, and ensureLatestBuildOutput on a page load when getBundleState() reports stale output. optimization.inlineConst must be false: with it on, the first bundle inlined an imported constant into the importer and the patch never reached it. laroux's dev client subclasses DevRuntime and implements import.meta.hot (accept for self and dependencies, dispose and data, prune, invalidate, on, off, send) with Vite's propagation rule and the react-refresh 0.18 runtime.
#2 Chromium (Node 26.12.0 and 26.13.1) and WebKit: a "use client" edit kept the counter at 4, the DOM showed it 47 to 49 ms after the write, no reload; a client module without a directive, lowered by transform.jsx.refresh, bubbled to the "use client" boundary and kept state; a server component edit refetched /_.rsc in a transition, the DOM showed it 247 to 264 ms after the write, with the counter and a third-party toggle's state kept; import.meta.hot carried data (null, 1, 2), ran dispose twice, called the accept callback with the new exports, echoed send through on, and ran prune when the import was dropped. invalidate() reloaded the page because the importer had no factory: the engine ships factories for the changed modules and the accept boundaries it finds. State is kept across edits, so the decision-51 fallback is not needed.
#2 rolldown 1.3.1 (the repo's bundler version): the DevEngine API is the same and the DevRuntime adds isEntry, isRunnableHere, loadLazyChunk and requestLazy; 60 worker-runner edits gave p50 274 ms and p95 303 ms, and the whole browser suite gave the same results, invalidate() included. React's development builds log an error under the nonce-only policy because they use eval for server call stacks, so the dev policy adds 'unsafe-eval'.
#3 Edit list, each from the pristine app, in Chromium and WebKit: counter.tsx marker; counter-label.tsx marker; page.tsx marker; hot-probe.ts value twice (the second makes its accept callback call invalidate), then counter.tsx drops the hot-probe import; the inline named action's body (":named-v0" to ":named-v1"); an anonymous inline action inserted above anon-a; the `// @laroux parallel sharedAction` pragma that stands in for concurrency: "parallel"; proxy.ts deny text; middleware.ts note and result suffix; heavy.tsx marker with its island closed; heavy.tsx marker with the island open after three clicks; about/page.tsx marker (outside the Defer's graph), then about-stats.tsx (the Defer target); "use client" and useState added to probe.tsx; layout.tsx four times for the key check. Tabs marked stale had their WebSocket blocked, so they hold what the page rendered.
#3 SA8: the named inline action kept its id across the body edit and both a live and a stale tab ran the new body. After the insert, the stale tab's post of anon-a ran the inserted function with no error: the ordinal counts every hoisted inline function. The flags change gave the old id 409 with the overlay text naming the options change in the stale tab, also before the next rsc:update; in the live tab the patched stub reached ClientActionButton through its refresh boundary and the call used the new id. With STUB_ACCEPT=1 (the stub self-accepts, as doc-3 18 said) the live tab kept the old reference and got 409 after the rsc:update too. proxy.ts and middleware.ts edits applied to the next page request and action call.
#3 S-I9: no heavy chunk was requested before the trigger. Editing heavy.tsx under the closed island registered the patch without running it; releasing the gate loaded the held chunk, which still held the old code, and the island showed "heavy v0" (NO_STALE_FIX=1); with the dev client running the module again from the patch's factory when the chunk registers it, the island showed v1 with no hydration error, and so did a later interaction without the release (NO_RELEASE=1). An open island kept clicks=3 across an edit. The fetch-mode Defer refetched once for an edit of its target and not for an edit outside its graph. Adding "use client" rendered the probe as an interactive client component without a reload in 223 to 295 ms once the client table was a real self-accepting module that adds only new references and the rsc:update waited for its patch; before that the tree named a reference the browser did not know, and replacing all entries made the held heavy island fail (no factory for a module the tab never ran). An island token and a sealed inline action rendered before four rebuilds still verified with .laroux/dev-keys; with a new key per generation the token got 400 and the action failed to unseal.
#3 Also seen: after a form action on a page with closed islands, React's development build logged "called use() to suspend in a previous render but did not call use() when it finished", the pattern of the Gate's second-render rule; not isolated further (TASK-297 input).
#4 doc-3: 6.1 (the ordinal counts named inline functions too), 17 ('unsafe-eval' in dev) and 18 (the stub does not self-accept, the render generation check for anonymous inline actions, the worker runner, builds in a replaceable child process, the held-chunk refresh, the client table module, the island refetch rule, the DevEngine setup, Fast Refresh paths, no fallback). The render generation check and the build child process are design rules from these results, not built in the spike. TASK-311 names the results it depends on.
<!-- SECTION:NOTES:END -->
