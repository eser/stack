---
id: TASK-284
title: 'Spike L-S3: islands on react-dom 19.3.1'
status: Done
assignee: []
created_date: '2026-10-24 01:30'
updated_date: '2026-11-20 23:59'
labels:
  - laroux
  - spike
  - track-l
milestone: m-7
dependencies:
  - TASK-189
priority: high
ordinal: 284000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
doc-3 section 22, spikes S-I2, S-I3, S-I4, S-I5 and S-I10, on the L-S1 prototype.
- S-I2: a root context change inside and outside a transition, new parent props, a navigation transition with never() islands, an action that returns a tree (doc-3 section 8.4), StrictMode, and root retries after a recoverable error. Validate the second-render self-open rule, waiting on chunks inside transitions, SavedHtml capture and segment-level mismatch containment.
- S-I3: interaction capture and replay, native-default targets left alone, opt-in submit with requestSubmit, the watchdog with a blocked or failing chunk and its disarm rule, React's form replay skipped, nested islands.
- S-I4: a 5,000-node article with one island, measured as laroux single root, laroux with never() around the article, and Astro 7.4 with client:visible: HTML plus inline Flight bytes, TBT and hydration time on a throttled mobile profile.
- S-I5: zero-JS detection with framework references excluded, buffering, first-reference flush timing, Fizz reveal scripts under `auto`, zero scripts under `none`.
- S-I10: `<laroux-island>` inside p, li, table rows and select; useId stability; the visible() descendant walk.

Run everything in the scratchpad on the pinned Node 26 minor; nothing lands in the repo. Record the results in this task's notes and update doc-3 where they change the design. Gates: TASK-297.

Plan key: L-S3. Effort: medium.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 S-I2's matrix is recorded case by case, including the action-refresh case
- [x] #2 S-I3 and S-I5 results are recorded, and the default interaction events and js mode are confirmed or changed in doc-3
- [x] #3 S-I4's byte and timing table is recorded against Astro
- [x] #4 S-I10 decides the marker element and whether an `as` prop is needed
- [x] #5 doc-3 is updated where a result changes the design, and every gated task names the result it depends on
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Setup: the L-S2 prototype with a fuller islands runtime (pre-hydration custom element with strategies, capture and replay, Gate with the second-render rule, SavedHtml, a per-island error boundary, zero-JS buffering, a client router), rolldown 1.2.14, react, react-dom and react-server-dom-webpack 19.3.1, @vitejs/plugin-rsc 0.5.39, Playwright 1.65.1 with headless Chromium 159 and WebKit 27.2, Astro 7.4.13 with @astrojs/react 7.1.9. S-I2, S-I3, S-I5 and S-I10 ran on Node 26.12.0 and the pinned 26.13.1 with the same results; S-I4 ran on 26.12.0; rolldown 1.3.1 was not rerun. Firefox 159 does not start on this macOS (TASK-283), so no Firefox check ran. Code and results: the session scratchpad l-s3 (test-si*.mjs, results/); nothing landed in the repo.
#1 S-I2 fixture: a layout with a client context provider, a never() and an interaction() island, and a page with interaction islands that read the context or not, an island inside a client parent, a page never() island and a visible() island below the fold, each child from its own module. Results in Chromium and WebKit, local chunks unless noted:
#1 Root context change, sync, code not loaded: committed in 19 ms; all 7 dehydrated islands opened through the rule (a context change reaches every dehydrated boundary under the provider, read or not), no recoverable error, no empty frame. In a transition: 18 ms, the same. Sync with the code loaded: 17 ms, no error.
#1 With 1.2 s island chunks: in a transition React kept the server HTML and committed at 1.22 s; sync, React client-rendered the boundaries, 6 SavedHtml copies stayed visible until the commit at 1.52 s (1.23 s in WebKit), and none were left after it.
#1 New props from a client parent, sync and in a transition: only that island opened and committed with the new value; the others stayed dehydrated.
#1 Navigation transition with a never() and an interaction island on the retained layout: committed in 56 ms (47 ms without release); both layout islands opened through the new Flight elements and kept their content. Releasing every dehydrated island at the start fetched the chunks of four islands on the page being left, so the release is scoped to retained layouts (doc-3 8.4).
#1 Action refresh (8.4 pass criterion): the tree committed in 45 ms, all 7 islands opened, never() and the below-the-fold visible() island included, with no error, and a click on a refreshed island counted. With a 600 ms action and 600 ms chunks the commit came at 627-650 ms when the chunks were released as the action started, 1,226-1,247 ms when released on the envelope and 1,230-1,269 ms with no release (three runs, both browsers and both Node versions).
#1 Without the rule: the transition cases (context, props, navigation, refresh) did not commit in 6 s; the sync context change client-rendered the 6 aliased islands with their HTML gone (commit after 104 ms).
#1 StrictMode on the development builds: each gate rendered once at hydration, no chunk loaded before a trigger, the interaction island counted the first click, and a context transition committed in 24 ms; React does not repeat a render that suspends.
#1 Recoverable error elsewhere: a mismatch in the page segment client-rendered that segment and its islands, while the layout islands stayed dehydrated with one gate render each (no root retry reached them); without the segment Suspense wrapper the document client-rendered and every island lost its server HTML.
#1 Once React is attached, a hover, focus, click, script click or Enter on a closed never() island made React attempt its hydration, the gate rendered a second time and opened (both browsers). A form in a never() island on a page with JS posted natively on the first click and through the action after a hover.
#2 S-I3 fixture: interaction islands with a div handling click, pointerdown and keydown, a link, an input and a label, an opt-in submit form posting a server action, a client-function form, and nested islands. Every case handled its event once in Chromium and WebKit: a click before React loaded (pointerover opened the gate, the click was replayed after commit), a click with React attached and the code not loaded (React dropped it, the replay delivered it), a click with the code prefetched (React hydrated synchronously and dispatched it; no replay), a key before React (focusin opened, keydown replayed), and a tap before and after React in mobile emulation.
#2 Native targets before React: the link navigated to its hash, typed text survived hydration, the label focused its input, and none was replayed, so React's handlers for those events did not run. Nested islands opened parent first and replayed to the inner target once.
#2 Opt-in submit, before React and with React attached: held, then one POST to `_.rsc` through requestSubmit after commit, the watchdog disarmed, no native post. Chunk never answering: one native document POST at the watchdog time (1.5 s, and 8.0 s with the default); chunk answering 404: the native POST 18 ms later. The client-function form: React's replay script ran its action once while laroux only opened the gate.
#2 A synthetic click with no pointer event before it was lost when click was not an opening event; with click in the default list it was replayed once, so click joins the defaults (doc-3 8.1). A hover alone opens the gate and loads the code.
#2 S-I5: zero-JS pages (only server content, only never() islands, only islands without client children) shipped no React, bootstrap or inline Flight and dropped the buffered Flight (about 0.6-1 KB each). Under `auto` a 300 ms boundary still came with Fizz's reveal and `$RT` scripts (2 scripts), and with JS off the fallback stayed; `none` rendered with onAllReady (first byte at 307 ms) with 0 scripts and the content shown without JS; a counted reference under `none` answered 500. A first counted reference inside a 500 ms boundary: the shell at 2 ms with no script, the reference counted at 502 ms, the buffered Flight, pre-hydration script and bootstrap flushed with the next HTML flush at 506 ms. `auto` stays the default (doc-3 8.3).
#2 SSR stream: inline Flight injected after every Fizz chunk broke the markup, since Fizz splits a flush inside tags (a #418 mismatch on /si2, a reveal script error on the article page); injected one macrotask after the flush it never did. The rows Flight defers past 3,200 bytes reached Fizz as pending lazies and gave the article page 618 `$RS` segment scripts (timing-dependent on smaller pages: 57 on one /si2 load); priming the first Flight burst and letting the client parse it before Fizz starts removed them and kept streaming. `progressiveChunkSize: Infinity` stopped Fizz outlining completed boundaries over 12,800 bytes behind a reveal script, which with the segment wrapper hid the whole article until the end of the document. A cold process outlined an island boundary once in 12 first requests while the client module import resolved. All four rules are in doc-3 8.5.
#3 S-I4, a 5,000-element article (625 sections) with one counter island at the top, median of 5 runs on a 412 x 823 mobile viewport with 150 ms RTT, 1.6 Mbps down and gzip on both servers; laroux with the 8.5 stream unless noted:
#3 Bytes: laroux single root 541.6 KB HTML (39.1 KB gzip), of which 343.7 KB inline Flight (19.9 KB gzip), 74 scripts, 78.1 KB JS; laroux with never() around the article the same within 0.3 KB; the L-S1 stream 622.6 KB (46.3 KB gzip) with 693 scripts; Astro client:visible 164.0 KB (16.4 KB gzip), 2 scripts, 69.3 KB JS.
#3 4x CPU: first contentful paint, island hydrated and blocking time from navigation start: laroux root 208 ms, 845 ms, 8 ms; never() 208 ms, 933 ms, 4 ms; Astro 240 ms, 791 ms, 0 ms; the L-S1 stream root 580 ms, 874 ms, 48 ms. 20x CPU: laroux root 532 ms, 1,508 ms, 504 ms (longest task 290 ms); never() 396 ms, 1,371 ms, 507 ms (207 ms); Astro 452 ms, 1,321 ms, 426 ms (214 ms); the L-S1 stream root 1,088 ms, 1,640 ms, 624 ms (541 ms). Every run counted a tap on the island.
#3 Uncompressed at 4x CPU the island hydrated at 4.23 s (laroux root) against 2.13 s (Astro), the bytes dominating. never() saves about 140 ms of hydration at 20x CPU but not the Flight copy of the article, the larger half of the gzipped HTML. S-I11 stays in phase 2 and the trade-off is documented (doc-3 23).
#4 S-I10 in Chromium and WebKit, without JS and with JS: in a `<p>` with a phrasing child the marker parsed in place and hydrated; with a block child the parser closed the paragraph, and the segment failed hydration (#418) and client-rendered. In a `<ul>` with an `<li>` child: in place, hydrated. In a `<tbody>` around a `<tr>`: foster-parented before the table, the row lost from it, #418. With `as="tbody"`: in place, registered, hydrated on click. In a `<select>` around an `<option>`: both browsers kept the marker, options and value intact, no error; `as="optgroup"` works too. useId: the server ids equal the client registry for nested, streamed and sibling islands, with no missing entry. visible(): an IntersectionObserver on the display: contents marker never reported intersecting; the walk through nested markers found one box each and opened parent first; a text-only child has no box and never opened.
#4 Decision: `<laroux-island>` stays the marker, with an `as` prop limited to tbody, thead, tfoot, tr and optgroup; `as` markers are registered from a scan when the pre-hydration script starts plus a MutationObserver (doc-3 8.2).
#5 doc-3: 4.5 (bots render with progressiveChunkSize Infinity), 8.1 (click in the default interaction events), 8.2 (the `as` prop and marker contexts, the S-I2 results, selective hydration opening never() islands, alias sharing per module, the replay contract, the visible() walk, segment containment), 8.3 (`auto` confirmed, the S-I5 results), 8.4 (release when a serial action starts, scoped navigation release, the never() form, watchdog results), the new 8.5 (the SSR stream rules), 17 (the island stylesheet on every page with a marker) and 23 (S-I4 numbers, S-I11 stays in phase 2). TASK-297 (gated), TASK-296 and TASK-300 name the result they depend on.
Development builds under the production CSP hydrate, and React logs that eval is blocked and drops its stack reconstruction; TASK-311 decides whether dev adds 'unsafe-eval'.
<!-- SECTION:NOTES:END -->
