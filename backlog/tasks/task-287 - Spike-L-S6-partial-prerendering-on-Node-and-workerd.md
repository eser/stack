---
id: TASK-287
title: 'Spike L-S6: partial prerendering on Node and workerd'
status: Done
assignee: []
created_date: '2026-10-24 01:30'
updated_date: '2026-11-21 03:20'
labels:
  - laroux
  - spike
  - track-l
milestone: m-7
dependencies:
  - TASK-189
priority: high
ordinal: 287000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
doc-3 section 22, spike S-I7. decision-54 puts partial prerendering in R1, so this spike decides how it ships, not whether; if it cannot work, record why and stop for the owner.
- Build: Flight prerender with dynamic APIs postponed, Fizz prerender with abort, the prelude and the postponed state.
- Request: stream the prelude, render Flight in full (no Flight resume in rsdw 19.3.1), then react-dom resume, on Node and in `wrangler dev`.
- Measure prelude TTFB, the full re-render cost, mismatches after data changes, and postponed-state size; decide where it is stored on Workers (bundled under a size budget, or a blocked static path).
- CSP with prelude hashes plus a nonce for the resumed part.
- A dynamic API outside any Suspense boundary on a partial route must be detectable at build time.

Run everything in the scratchpad on the pinned Node 26 minor; nothing lands in the repo. Record the results in this task's notes and update doc-3 where they change the design. Gates: TASK-301, TASK-309.

Plan key: L-S6. Effort: medium.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The prelude plus resume works on Node and in `wrangler dev`, or the failure is recorded and the owner is asked
- [x] #2 The measurements and the Workers storage choice are recorded
- [x] #3 The CSP approach for partial routes is confirmed or nonce mode is refused on them
- [x] #4 doc-3 is updated where a result changes the design, and every gated task names the result it depends on
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Setup: scratchpad/l-s6, the L-S4 framework with partial-route code added (request-store postponing, prerenderPartial and partialResponse in the rsc entry, prerenderHtml, earlyHtml and resumeHtml in the ssr entry, ppr.mjs as the build step, the Node host and Worker loaders). rolldown 1.2.14, react, react-dom and react-server-dom-webpack 19.3.1, builds with the 8.5 rules (SSR priming, progressiveChunkSize Infinity for dynamic renders). Node 26.12.0, repeated on 26.13.1 and on rolldown 1.3.1 (scratchpad/l-s6-131) with the same results. wrangler dev 4.166 local only. Playwright 1.65.1 with Chromium 159 and WebKit 27.2. Fixtures: a page with static data (40 ms), a client island, an async cookie hole with a client component (100 ms), a sync cookie hole and a connection() hole; a 5,000-element article with one hole; a keyed product list with a hole per item; a hole before slow static data; static data through a cache; static data over HTTP; a dynamic API outside any Suspense; a route without holes.
#1 Build: Flight prerender with dynamic APIs throwing a never-settling promise halts the task and writes no row, for a sync throw, an async await and an async throw alike (probe). Fizz prerender of the halted rows on a stream left open, aborted when quiet; with the stream closed the rows became "Connection closed." errors and the prerender had no holes (probe). The prelude ends with </body></html> although holes follow, so the build strips it; build-time modulepreload links are stripped and sent again with the nonce after the prelude, with the pre-hydration script and the bootstrap.
#1 Request on Node and in wrangler dev: prelude written at once, then Flight rendered in full and react-dom resume of the postponed holes with inline Flight. In Chromium and WebKit, on both targets, the small page, the 5,000-element page and the list page hydrated with no recoverable error, the static and in-hole counters worked, holes held the cookie values, no CSP violation; each module fetched once on the small page.
#1 resume consumes the postponed state: with one parsed object shared by requests the second response had no holes, and the browsers logged React error 419 and client-rendered them; every request now parses (Node) or clones (Workers) its own copy.
#1 Quiet detection (process.getActiveResourcesInfo, three calm turns): an allow-list of resource kinds missed undici's TCPSocketWrap, so a route whose static part fetched over HTTP was aborted early and misreported; every resource except the idle kinds now counts. A baseline taken per route let a leftover timer of an earlier route hide a running one on the workerd build; the baseline is taken once and each route first waits for leftovers. With a 600 ms static fetch the route waited and prerendered (644 ms).
#1 Detection of a dynamic API outside every Suspense: the route generator's segment Suspense wrapper postpones the whole page segment instead of emptying the prelude, so the prerender gives the wrapper a sentinel fallback; a prelude containing it fails the build with "cookies() in Page". An empty prelude covers a dynamic API above the segment (probe). Static work cut off by an early abort gives the same symptom.
#1 A partial route with no holes has postponed state null and keeps </body></html>.
#2 Node, p50 of 40, identity encoding, 40 ms static, 100 ms hole: first static byte 0.8 ms partial against 41.7 ms dynamic (small page), 4.2 ms against 41.8 ms (5,000 elements); hole at about 102 ms on both; CPU per request 1.95 against 1.84 ms and 7.7 against 11.0 ms; HTML 15,055 against 15,156 bytes and 543,713 against 544,219.
#2 workerd (wrangler dev), same setup: first static byte 2.2 ms bundled and 3.3 ms from assets against 44.2 ms dynamic (small page), 5.6 and 6.1 ms against 44.2 ms (5,000 elements); holes at about 105 ms. With gzip, wrangler dev delivered every response, partial or dynamic, only at its end (about 106 ms); identity encoding streamed.
#2 Holes wait for uncached static data: with 300 ms static data and a 10 ms hole, the hole arrived at 302 ms on the partial route and 11 ms on the dynamic one (Node), 306 against 14 ms (workerd), also with the hole first in the document; with the static data cached, 12 ms (Node) and 15 ms (workerd).
#2 Data changes after the build: a changed static text gave one React error 418 and a client render of the page segment with the new data, in both browsers on both targets; a keyed item added before the holes the same; a removed item also failed the resume on the server ("Couldn't find all resumable slots by key/index") and its boundaries were client-rendered. Final content right every time.
#2 With unchanged data the request render's Flight rows equal the build's, ids included, except row 0 (Node: 4 of 5, 3 of 4 and 621 of 622 rows).
#2 progressiveChunkSize Infinity is stored as null in the JSON postponed state (12800 by default); MAX_SAFE_INTEGER survives. A probe with a nested boundary in a hole showed the same resume output for all three.
#2 Sizes: postponed state 676-928 bytes per route with holes (at most 453 gzip), prelude 806 bytes (small) and 183,616 bytes (14,030 gzip, 5,000 elements); records 0.4-14.7 KB gzip; prerender 8-76 ms per route.
#2 Workers storage: bundled ES modules per route, imported lazily and cloned per request, or static assets under /_laroux/ppr/ read through env.ASSETS.fetch; the Worker answers 404 to /_laroux/ppr/* from outside, checked. The seven records added 19 KB gzip to a 213 KB Worker. First request after a restart about 8 ms slower in both modes. Choice: bundled within 64 KB gzip per route and 256 KB in all, assets beyond (doc-3 10.2).
#3 CSP: one header with the prelude's hashes and the request's nonce (script-src 'nonce-...' 'sha256-...' 'strict-dynamic'; style-src 'self' 'nonce-...' 'sha256-...'); a prelude holds one inline script (React's $RT timer) and the island style. Zero violations in Chromium and WebKit on Node and workerd; nonce mode stays on for partial routes.
#4 doc-3 updated in 10.2 (all rules and numbers above), 20 (prerender step aborts when quiet) and 23 (parity row). TASK-301 and TASK-309 name the results they depend on.
Not run: Firefox (does not start on this macOS); a real Workers deploy or the edge Cache API; a POST to a partial route.
<!-- SECTION:NOTES:END -->
