---
id: TASK-293
title: 'laroux: /rsc runtime core (reference table, dispatch, envelope, keyring, sealing, request store, host port)'
status: Done
assignee: []
created_date: '2026-10-24 01:30'
labels:
  - laroux
  - track-l
milestone: m-7
dependencies:
  - TASK-282
  - TASK-283
  - TASK-288
  - TASK-241
priority: medium
ordinal: 293000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
doc-3 sections 3, 4.2, 4.4, 6 and 7.4. In @eserstack/laroux `/rsc`:
- the frozen, null-prototype server reference table; lookup before any body read with Object.hasOwn, function type, `$$typeof` and `$$id` checks; unknown ids never import a module
- the route-binding check from the binding manifest (or the root-bound fallback L-S1 decides)
- dispatchAction, dispatchFormPost and dispatchJson, with onAction hooks and pre middleware before decodeReply, unseal inside the handler wrapper, post middleware, the handler, output validation and effects capture
- the v1 envelope encoder with `tree`, `redirect` and `invalidate`, and the parallel-action rule
- the keyring (`LAROUX_KEYS`, `LAROUX_SECRET`), HKDF subkeys per purpose, AES-256-GCM and HMAC on WebCrypto, expiry rules and the cacheable-output rules of section 6.4, the build-kid startup check and the missing-keyring startup failure
- the request store, one AsyncLocalStorage per environment under `Symbol.for("laroux.requestStore:" + env)`
- the HostContext, CacheProvider, SessionDriver, RateLimiter and Keyring port types
- the startup check that react, react-dom and rsdw report the same exact version and meet the advisory floor
- the version ranges of decision-59: rsdw and @vitejs/plugin-rsc on a tilde range of the newest stable release when this task starts (~19.3.1 and ~0.5.38 on 2026-10-24; check npm again first), and react and react-dom peers from the same version

New subpaths ship beside the existing laroux exports (additive in 5.x). Rules: javascript-practices, frontend-practices, security-practices where the section touches input, keys or output.

L-S1 result (TASK-282): route binding is precise, so there is no root-bound fallback; the serverManifest is a Proxy over the table that throws on any key that is not a well-formed own id, and the require answers a memoized promise of a one-export null-prototype module (doc-3 7.1 and 7.4).

L-S2 result (TASK-283): the envelope commits its tree in the action's transition and a parallel action turns refresh into `invalidate`; the body cap is resolved from the id before any read and a counted stream feeds formData() on Node and workerd; `replyArraySize` defaults to 1e6 and Node gets no decode pool; handler wrappers live in the require, because plugin-rsc ignores what the registration returns (doc-3 4.2, 7.1, 7.9 and 19).

L-S7 result (TASK-288): an action id the build does not know answers 409 with `x-laroux-action-unknown` (a moved action and a changed flags byte both change the id), a known id outside its binding stays 404; a seal is `<kid>.<exp>.<iv+ciphertext>` with kid and exp in the additional data, and a kid the keyring lacks or an expired seal answers 409 (`x-laroux-seal`), a forged one 400; every response carries `x-laroux-build: <buildId>~<keyring fingerprint>`; `LAROUX_KEYS` kids are `[A-Za-z0-9_-]{1,32}` and unique, keys canonical base64, base64url fields decode canonically only, MACs are checked by WebCrypto alone; startup refuses a build whose laroux-build-keys.json names a kid the keyring lacks; no-JS skew posts get a 409 page (doc-3 4.4, 6.2 and 6.3).

Plan key: L4a. Effort: large.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Unit tests cover table lookups (unknown, `#`, `*`, empty and prototype-key ids), route binding, per-purpose key separation, tamper, expiry, retired kids and the build-kid check
- [x] #2 A test shows a forged plaintext bound argument fails with 400 before the handler runs, on the RPC, `$h` and `$ACTION_REF_` paths
- [x] #3 A test registers the request store twice in one environment and gets a startup error, and once each for rsc and ssr without one
- [x] #4 The React contract suite of doc-3 section 21 runs against the runtime
- [x] #5 The laroux README documents the new API with examples, and the gate passes
<!-- AC:END -->
## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Flight runtime (owner decision, 2026-11-22): no react-server-dom-webpack package. The npm package requires webpack as a peer and installs neo-async, acorn-loose and webpack-sources; laroux imports the same 19.3.1 runtime from the copy @vitejs/plugin-rsc vendors (`@vitejs/plugin-rsc/vendor/react-server-dom/server.node` and `server.edge`), so no package was added and rolldown bundles it. package.json: @vitejs/plugin-rsc moved from ^0.5.39 to ~0.5.39, since its range now pins the Flight version; react and react-dom are peers ~19.3.1 and devDependencies ~19.3.1 for the tests (already in the store, nothing downloaded). decision-59 and doc-3 sections 2 and 19 are amended to match.
Subpaths: `/rsc` (the core, loads without the react-server condition), `/rsc/flight-node` and `/rsc/flight-edge` (flightServer and registerServerFunction over the vendored builds; both need react-server). They are two plain subpaths instead of one conditional export because gen-library-manifests supports file-path exports only; the adapter (TASK-309, TASK-312) picks one by target.
#1 reference-table.test.ts: unknown, `#name`, `#*`, `#`, empty, `__proto__`, `constructor`, `toString` and `hasOwnProperty` ids find nothing in the table, throw in the server manifest Proxy and never import a module; the require answers one memoized null-prototype module with only the registered export and refuses an export that is not a function or is registered under another id. dispatch.test.ts: a malformed id 400, an unknown id 409 with x-laroux-action-unknown, a known id outside its binding 404, all before the body is read. seal.test.ts and keyring.test.ts: purpose and id separation, tamper, an edited expiry (400), expiry (409), a retired kid (opens while listed, 409 unknown-kid after), a same-kid other key, canonical base64url only, MACs by crypto.subtle.verify; the LAROUX_KEYS parser rules of L-S7, errors that never name the key, the dropped variables, dev keys outside development. startup.test.ts: the build-kid check and the missing-keyring failure.
#2 dispatch.test.ts "forged bound arguments": a plaintext first argument to a sealed-bound action answers 400 with the handler never called, on the RPC path, through a `$h` reference bound by the client and passed in another call's arguments, and through `$ACTION_REF_` fields of a no-JS post. The handler wrapper lives in the require (createServerRequire), opens the seal before anything else and records the failure on the request, so dispatch answers it even if app code catches the error. Genuine seals open on the RPC and no-JS paths.
#3 request-store.test.ts: a second registerRequestStore("rsc") throws a StartupError; one store each for rsc and ssr registers without one; 50 concurrent requests read their own state. Registration is a function the rsc and ssr laroux modules call when they load (TASK-295 for /rsc/server, TASK-300 for /ssr).
#4 react-contract.test.ts runs against the vendored builds: encodeReply and decodeReply across the `$$`, `$D`, `$n`, `$undefined`, `$Infinity`, `$-Infinity`, `$NaN`, `$-0`, `$Q`, `$W`, `$@`, `$K`, `$B`, `$T` and `$h` tags (each tag asserted, so a wire change fails), temporary references returned as the same object, the decoder's bind call (client-bound arguments reach the wrapper first), Fizz form fields (`$ACTION_ID_` for a server function form, `$ACTION_REF_` and `$ACTION_KEY` with the plaintext initial state for useActionState) posted through dispatchFormPost with decodeAction and decodeFormState, the wrapper's opaque prevState marker on that path, and the startup same-version check on the installed react, react-dom and vendored Flight. Fizz renders in a worker thread: Node caches a bare `require("react")` per directory, and react-dom's react-server build and Fizz share `react-dom/cjs`, so one process cannot load both. Deferred: the scheduled run against react@latest and react@canary is a CI workflow, with the conformance fixtures (TASK-315).
#5 README: an RSC Runtime section (wiring sketch, dispatch order, the handler wrapper, the envelope, the keyring and seals, startup checks, the request store) and its API table, marked experimental; the transforms example now names `/rsc/flight-node` and the vendored client. `pnpm ok` passes.
Left to later tasks: the guard itself (TASK-299; dispatch takes it as a port and calls it inside dispatch), defineAction, defineQuery, ActionError, redirect(), refresh() and the other request APIs, timeoutMs and bindSealed (TASK-295; they attach ActionMeta and the ACTION_ERROR and CONTROL_SIGNAL brands this task reads), query and island endpoints (TASK-295, TASK-298), loading the keyring per process, reading laroux-build-keys.json and exiting on a StartupError (TASK-308), the define and inject of `__webpack_require__` and the Flight version (TASK-309), `.laroux/dev-keys` (TASK-311), bindToSession (TASK-302).
Open for the owner: (1) sealed bound values must be JSON values, as in the spikes; Date, Map or BigInt captures throw at seal time (the island props codec could carry them later). (2) A redirect in a parallel action in production answers with `redirect` and no tree; section 7.4 says such effects become `invalidate`, which has no meaning for a redirect. (3) The JSON endpoint answers an expected ActionError with its `status` (400 by default) and an unexpected error with 500 and a digest; doc-3 does not say. (4) A body that misses the bodyReadMs deadline answers 408 REQUEST_TIMEOUT, a code section 4.4 does not list. (5) A no-JS post with no action field answers 404.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
@eserstack/laroux/rsc holds the R1 runtime core: the frozen null-prototype reference table with its throwing server manifest Proxy and one-export require, dispatchAction, dispatchFormPost and dispatchJson with onAction hooks and pre middleware before the decode, the handler wrapper (unseal, opaque prevState, `$ACTION_` removal, input validation, post middleware, output validation), the v1 envelope with tree, redirect and invalidate and the parallel rule, the keyring with per-purpose HKDF subkeys, AES-256-GCM seals and HMAC on WebCrypto, the request store per environment, the host port types, the Flight header policy and the startup checks. The Flight runtime is the copy @vitejs/plugin-rsc vendors, exported for Node and Workers as /rsc/flight-node and /rsc/flight-edge, so no webpack package is installed. 98 new tests, among them the React contract suite against the vendored builds.
<!-- SECTION:FINAL_SUMMARY:END -->
