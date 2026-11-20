---
id: TASK-283
title: 'Spike L-S2: server function protocol, guard tables and CSP threading'
status: In Progress
assignee: []
created_date: '2026-10-24 01:30'
updated_date: '2026-11-20 22:29'
labels:
  - laroux
  - spike
  - track-l
milestone: m-7
dependencies:
  - TASK-189
priority: high
ordinal: 283000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
doc-3 section 22, spikes SA1, SA2, SA4, SA10, SA11, SA14 and SA15, on the L-S1 prototype.
- SA1: the v1 envelope with `tree` in one Flight stream with temporary references; commit in the same transition; useOptimistic revert; the useActionState queue; parallel actions never carry a tree.
- SA2: progressive enhancement through laroux's own stubs: `$ACTION_ID_`, `$ACTION_REF_`, the permalink and `$ACTION_KEY`, decodeAction and decodeFormState, hydrateRoot formState, getActionResult for unbound actions, the state-mode prevState marker on the no-JS path.
- SA4: a byte-counting stream plus request.formData() on Node and workerd, memory at the caps, resolveBodyCap before any read.
- SA10: fuzz decodeReply with arraySizeLimit 1e5 and record CPU per request on Node and workerd; decide whether Node needs a decode worker pool.
- SA11: in-process redirect render with cookies set before the redirect and the target route's proxy.ts running.
- SA14: record Sec-Fetch-Mode, Dest and Site for HTML form POSTs (JS off, before hydration, React's form replay, inside a same-origin iframe) and for fetch calls to `_.rsc`, in Chromium, Firefox and WebKit, driven by Playwright (decision-57).
- SA15: nonce threading through Fizz, the rsdw edge client, inline Flight, the bootstrap and the pre-hydration script, with no CSP violations on streamed pages.

Run everything in the scratchpad on the pinned Node 26 minor; nothing lands in the repo. Record the results in this task's notes and update doc-3 where they change the design. Gates: TASK-293, TASK-295, TASK-296, TASK-299, TASK-300.

Plan key: L-S2. Effort: medium.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 SA1, SA2, SA4 and SA11 results are recorded with the fixture code
- [x] #2 SA10 records CPU per request for the fuzz corpus on both targets and a decision on a Node decode pool
- [ ] #3 SA14 records the observed Fetch Metadata for every case in three browsers, and doc-3 section 5's table is updated to match
- [x] #4 SA15 shows zero CSP violations on a streamed page with islands
- [x] #5 doc-3 is updated where a result changes the design, and every gated task names the result it depends on
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Setup: the L-S1 prototype (rolldown 1.2.14, react, react-dom and react-server-dom-webpack 19.3.1, @vitejs/plugin-rsc 0.5.39) extended with a request store on AsyncLocalStorage (cookies, refresh, redirect, getActionResult, nonce), a counted body reader, the v1 envelope, the client queue, a proxy.ts chain and per-request CSP. Every check ran on Node 26.12.0 and the pinned 26.13.1 with the same results (builds 146-208 ms); browsers: Playwright 1.65.1 with headless Chromium 159.0.8154.6 and WebKit 27.2; workerd 1.20260730.1 through Miniflare 4.20260730.0. The fixture code is in the session scratchpad (l-s2/app, test-*.mjs, fuzz-*.mjs, workerd/); nothing landed in the repo.
#1 SA1 fixture: /sa1 renders a server count and item list and a client component with useActionState(bump), useOptimistic over addItem, an echo action and serial and parallel action pairs; the server records start and end of every call. Three quick submits ran bump 0, 1, 2 one after another (server max concurrency 1) and committed once: the layout-effect log shows 0/0 pending, then 3/3, and no commit with new action state and an old tree. useOptimistic went `apple (pending)` to `apple` with no gap, and on `ok: false` from `apple|fail-pear (pending)` back to `apple`. Temporary references: a sent object holding a function and a React element came back as the same object, function and element. Two serial actions started together ran one after another; two parallel ones overlapped (max 2) and both envelopes had no tree and carried `invalidate` although the handler called refresh().
#1 SA2 fixture: /sa2 with a useActionState form with permalink `/sa2` imported by a client component, a module-level action used from a server component with getActionResult, and an unbound action imported by a client component. With JS off, Fizz rendered `$ACTION_REF_3`, `$ACTION_3:0` ({id, bound: "$@1"}), `$ACTION_3:1` (the bound initial state as plaintext) and `$ACTION_KEY` = `p/sa2` for the state form, and `$ACTION_ID_<id>` for both unbound forms, the client-imported one through laroux's createServerReference stub. Two no-JS posts gave 1:first and 2:second (prevState came from the hidden field each time); getActionResult returned {data} for both unbound actions; a post with the bound state changed to n=999 reached the handler and rendered 1000:forged. hydrateRoot with formState: a native post (form.submit() skips React) answered 1:native, hydrated without recoverable errors, and a JS submit then gave 2:with-js.
#1 SA2 prevState marker: plugin-rsc's server transform registers a module-level export by side effect and ignores what $$registerAction returns, so the wrapper moved into the require shim. With it, a state-mode action without usesPrevState got the opaque marker on both paths (the client sent the plaintext initial state without JS and a `$T` temporary reference with JS). The stub's first marker, an instance of a class whose prototype has a null prototype, went over the wire as `{}`: encodeReply sends `$T` only when the prototype is null or the prototype's prototype is not null, so the marker is a null-prototype object. On the JS path the FormData argument also held `$ACTION_REF_5`, `$ACTION_5:0`, `$ACTION_5:1` and `$ACTION_KEY` (React posts the Fizz hidden fields), so laroux strips `$ACTION_` keys before the handler.
#1 SA4 on Node and workerd: the cap comes from the id before any read; Content-Length 2 MiB + 1 got 413 in 5-21 ms; a 100 MiB body without Content-Length stopped at the cap after the client pushed 1.9-3.3 MiB, while server RSS rose by at most 0.6 MB on Node and 1.3 MB on workerd; 301 parts, 9 files and a file over fileSize got 413; a 50 MiB upload with an unknown id got 404 with the body unread. 30 sequential requests at the cap (200 parts, 8 files of 120 KiB) took 3-4 ms each on Node, heap flat, RSS +9 to +24 MB, and 6 ms each on workerd with RSS 72 to 94 MB. In 20-run loops undici saw a reset instead of the early 404 or 413 in 0 to 8 runs on both targets, whether or not the Node host forced `connection: close`, so the host keeps Node's default.
#1 SA11 fixture: /sa11 with a JS button and a no-JS form for an action that sets a cookie and redirects to /sa11/target, whose proxy.ts records the cookie it sees. With JS: one POST /sa11/_.rsc answered 200 with `x-laroux-action: redirect`, the envelope held the target tree, history grew by one, the target rendered `proxy ran, cookie=<value>` and the browser stored the cookie. Without JS: POST /sa11 303, GET /sa11/target 200, same proxy and cookie result.
#1 SA13 correction: the binding walk has to stop at laroux's virtual modules. rsdw reaches the reference table through the injected require (page.tsx -> rsc-runtime -> rsdw server -> rsc-require -> reference table -> every action module), so with more routes than L-S1 had, every action was bound to every segment because the table loaded after the action modules. With the stop the binding was exact again.
#2 SA10 corpus: 29 payloads up to 1 MiB (flat arrays, deep nesting, 5e4 keys, $-strings, dates, BigInts, fan-out through shared references, chains of 2e4 parts, maps, sets, FormData, typed arrays, streams, iterators, temporary references, prototype keys, unknown server references) plus 2000 random mutations. In process on Node (median CPU of 5 runs): worst 9.2-11.3 ms at arraySizeLimit 1e5 and 9.1-10.4 ms at 1e6, single runs up to 20 ms and 47 ms with a GC pause; random worst 13 ms; no decode stayed pending. Over HTTP with laroux's caps: Node 8.7-12.2 ms CPU for body read plus decode, workerd up to 13 ms wall time minus a 0.6 ms ping; payloads of 2e4 parts are refused by the body cap before decoding.
#2 SA10 limit: rsdw 19.3.1 counts array elements and the characters of strings inside arrays and throws only for arrays of more than one element. At 1e5 it rejected an array of 1e5 numbers, an array of 200 strings of 1000 characters and the argument list [a 200 000-character string, 1]. Fan-out, deep nesting and 301-digit BigInts are rejected at 1e6 as well, so `replyArraySize` defaults to 1e6.
#2 Decision: no decode worker pool on Node.
#3 Chromium 159 (headless shell, the only Playwright browser installed): JS-off form post: navigate, document, same-origin, user ?1, Origin set. Same in a same-origin iframe with dest iframe. Submit before hydration of a server-action form: a native post with the same values (React replays only forms whose action is a client function). React's replay of a client-function form submitted before hydration, a React form action after hydration, the same in a same-origin iframe, and fetch to _.rsc: cors, empty, same-origin, Origin set. Cross-site form post (localhost to 127.0.0.1, and a.localhost to b.localhost, which Chromium treats as cross-site): navigate, document, cross-site with the foreign Origin. A cross-site fetch with x-rsc-action failed its preflight and never reached the server; without the header, mode no-cors arrived as no-cors, empty, cross-site. WebKit 27.2 (Playwright webkit 2388), every case: the same mode, dest and site as Chromium, with no Sec-Fetch-User on any request; cross-site fetch with x-rsc-action failed its preflight (`Load failed`) and never reached the server; React's replayed form went as text/plain instead of multipart. Firefox 159 (Playwright firefox 1572) was installed but exits at startup with `Could not find profile folder.` on macOS 27.0.1, through Playwright, a profile in the scratchpad, XRE_PROFILE_PATH and outside the command sandbox, so Firefox is not recorded and AC #3 stays open. doc-3 section 5 records Chromium and WebKit, and its table stays provisional until Firefox is recorded.
#4 SA15: a streamed page with three islands and a 300 ms Suspense boundary under `default-src 'self'; script-src 'nonce-…' 'strict-dynamic'; style-src 'self' 'nonce-…'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'` had zero securitypolicyviolation events and zero console errors in three runs on Node 26.12.0 and one on 26.13.1: 9 scripts and 4 modulepreload links, all with the nonce (Fizz `nonce: { script, style }`, rsdw client `nonce`, the inline Flight and the pre-hydration script and stylesheet injected after `<head>`, preloadModule with the request nonce from an AsyncLocalStorage in the ssr graph). With a `style="display:contents"` attribute on laroux-island the page had one style-src-attr violation per island, so the stylesheet replaces it. Without the nonce on preloadModule Chromium reported nothing but fetched counter and toggle twice.
#5 doc-3: 4.2 (the transition commit), 5 (Chromium Fetch Metadata, provisional table), 7.1 (handler wrapping in the require), 7.2 (the prevState marker, `$ACTION_` stripping), 7.4 (the binding walk stops at virtual modules), 7.7 (redirect), 7.9 (replyArraySize 1e6, no decode pool), 17 (nonces, the island stylesheet) and 19 (body handling). TASK-293, TASK-295, TASK-296, TASK-299 and TASK-300 each name the result they depend on.
<!-- SECTION:NOTES:END -->
