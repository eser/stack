---
id: TASK-282
title: 'Spike L-S1: three-graph RSC on plain rolldown with rsdw and plugin-rsc transforms as dependencies'
status: Done
assignee: []
created_date: '2026-10-24 01:30'
updated_date: '2026-11-20 18:04'
labels:
  - laroux
  - spike
  - track-l
milestone: m-7
dependencies:
  - TASK-189
priority: high
ordinal: 282000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
doc-3 section 22, spikes S1, SA3, SA13 and S-I1.
- S1: build rsc scan, rsc, client and ssr with plain rolldown 1.2.14, all server graphs fully bundled, with react-server-dom-webpack 19.3.1 and @vitejs/plugin-rsc's /transforms installed as plain dependencies (decision-48). Lower TS and JSX with rolldown/utils transformSync before the transforms. Fixtures: a .tsx "use client" with type-only and destructured exports, inline "use server" in a .tsx component, and a third-party "use client" package. Check hydration without mismatch, the action round trip and no-JS form, one React per graph, modulepreload links per reference flushed mid-stream, `node dist/server/index.js` from a directory with no node_modules, and build time. Record exactly what the two dependencies install (`pnpm why vite`, `pnpm why webpack`, install size), because decision-48 falls back to vendoring if they break the bundled graphs.
- SA3: the id-keyed serverManifest and the `__laroux_rsc_require__` shim with the webpack globals supplied through the bundler's generic define and inject; `#`, `*`, empty and prototype-key ids fail; a forged `$h` with plaintext bound arguments fails at unseal.
- SA13: compute the route segments that reach each action and Defer target from rolldown's per-entry graphs, including client-imported actions, shared chunks and dynamic imports.
- S-I1: alias references `<ref>~d` plus the hold policy; a held alias blocks only the lazy element; no chunk request before the trigger; SSR emits no modulepreload for aliases; resolveDirective through barrels and package exports.

Run everything in the scratchpad on the pinned Node 26 minor; nothing lands in the repo. Record the results in this task's notes and update doc-3 where they change the design. Gates: TASK-290, TASK-293, TASK-294, TASK-297, TASK-309.

Plan key: L-S1. Effort: medium.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 S1's checks are recorded with build times and the dependency install report, and the result says whether plain dependencies work or vendoring is needed
- [x] #2 SA3 and SA13 results are recorded, including whether route binding is precise enough to ship or falls back to root-bound
- [x] #3 S-I1's alias and hold behavior is recorded against rsdw 19.3.1 and rolldown 1.2.14
- [x] #4 doc-3 is updated where a result changes the design, and every gated task names the result it depends on
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Setup: Node 26.12.0 and the pinned 26.13.1 (full run on both), pnpm 12.18.0, rolldown 1.2.14, react, react-dom and react-server-dom-webpack 19.3.1, @vitejs/plugin-rsc 0.5.39, Playwright 1.65.1 with headless Chromium. Fixture: a root layout and two routes; a .tsx "use client" module with type-only and destructured exports; an inline "use server" with a captured value in a .tsx page; "use server" modules imported by both routes, only by a client component, and only through a dynamic import; a third-party "use client" package behind a barrel and an exports map; three interaction Islands; a Defer; a slow Suspense boundary. Nothing landed in the repo.
#1 Build: rsc scan, client, rsc, ssr, then a generated dist/server/index.js. TS and JSX lowered with rolldown/utils transformSync, then parseSync and plugin-rsc's transforms; all server graphs fully bundled. The four passes take 125-147 ms in process (0.24 s wall) over repeated runs; dist/server 780 KB, dist/client 264 KB.
#1 Checks, three browser runs each on both Node versions: hydration with no recoverable or console error; the JS action round trip (the sealed inline action's envelope tree commits and client state survives) and a client-imported action; no-JS posts of the inline and module-level forms through decodeAction and decodeFormState; one React per graph (rsc: react.react-server only; ssr: one react and react-dom; client: one copy in the entry chunk); a modulepreload per reference, the late reference's link flushed in the second HTML chunk (shell at 18-54 ms, link at about 320 ms); `node dist/server/index.js` served from a copy with no node_modules on any parent path.
#1 Install: on top of react, react-dom and rolldown (7 packages, 26 MB), the two dependencies under pnpm's default auto-install-peers give 97 packages and 101 MB. `pnpm why vite`: vite 8.3.8 through @vitejs/plugin-rsc and vitefu, with a second rolldown 1.2.19. `pnpm why webpack`: webpack 5.112.2 through react-server-dom-webpack, with terser, @webassemblyjs, ajv and browserslist. With auto-install-peers=false: 24 packages, 34 MB, `pnpm peers check` reports vite and webpack missing, and the build and every browser check still pass. plugin-rsc also ships its own rsdw copy (dist/vendor, 2 MB) that /transforms never loads.
#1 Result: plain dependencies work and nothing is vendored; decision-48 holds. The /transforms declarations import ESTree from vite: without vite installed, tsc types the AST parameters as any, so laroux keeps vite as a devDependency. rolldown 1.3.1, the version the repo's bundler locks, gave the same binding manifest and the same browser, HTTP and stream results in 136-149 ms.
#1 rsdw-webpack's SSR module hint preinits a classic script, which cannot load an ES module chunk, so the ssr require calls ReactDOM.preloadModule when React reads an export; the link flushes with the boundary that needs it. Ids of package modules hash `<package>/<path>`, never the pnpm store path.
#2 SA3: transform.define maps `__webpack_require__` and `__webpack_chunk_load__` to `__laroux_<env>_require__` and `__laroux_<env>_chunk_load__`, and transform.inject imports them from the shim into rsdw's CommonJS builds in all three graphs. Against server.node 19.3.1: with a plain manifest and a whole-module require, `<id>#other` called another export of the module. A null-prototype table with a one-export module stops that, but `<id>#` and `<id>#*` still decode to the module object. A Proxy manifest that throws on any key that is not a well-formed own id rejects `''`, `#`, `*`, `x#y`, `<id>#`, `<id>#*`, `<id>#other`, `<id>#__proto__`, `__proto__`, `constructor`, `toString` and `hasOwnProperty`, in decodeAction and in a `$h` reply. The require must memoize its promise: rsdw reads the status of the promise a second call returns and otherwise throws undefined.
#2 SA3 sealing: forged plaintext bound arguments fail with UnsealError on the `$h`-in-arguments, `$ACTION_REF_` and RPC paths, and the server answers 400; a genuinely sealed value runs. The WebCrypto seal is a Promise bound argument: Flight sends it as a promise row, and Fizz writes it into the `$ACTION_n:k` fields once it resolves.
#2 SA13: binding from the module graph (each segment's rsc scan importedIds and dynamicallyImportedIds, plus the client graph of every client reference it reaches) was exact for a shared action module in a shared chunk, a client-imported action and a literal dynamic import. Each segment's chunk closure matched the module view; only the rolldown runtime and node builtins differed. Over HTTP an action answers 404 outside its segments and 200 inside. Client-imported actions never enter the rsc graph, so the client pass runs before the rsc pass to register them. A template-literal dynamic import stays a runtime import without a warning and fails from dist, so it becomes a build error. Route binding is precise enough to ship, with no root-bound fallback.
#3 S-I1: transform (i) on the lowered `jsx(Island, { when, children })` calls rewrote Heavy (direct import), Toggle (package barrel and exports map) and Badge and Late (local barrel, named re-export and `export *`) to `\0laroux-alias:` modules that register `<ref>~d`. The client manifest gives an alias the chunk id `hold:<ref>~d`, and the browser `__webpack_chunk_load__` holds it until the gate releases it.
#3 Against rsdw 19.3.1 on rolldown 1.2.14 and 1.3.1: the heavy chunk was not requested before the trigger and loaded after it; the held alias blocked only its lazy element (the counter, the toggles and the late content hydrated and worked meanwhile); SSR emitted no modulepreload for an alias-only module. A module that is also used outside an island still loads, since only the alias is held.
#3 The interaction listener must sit on window in the capture phase. React's capture listener on the root stops propagation of a click that targets a dehydrated boundary and attempts synchronous hydration, which renders the Gate a second time. The second-render rule is required: without it the action's tree refresh never committed while an island was closed, and nothing reported it (S-I2 input for TASK-284).
#4 doc-3: section 2 (plain dependencies, the install footprint, vite types), 6.1 (package-relative ids), 7.1 (the strict manifest and the memoized require), 7.4 (module-graph binding, the non-literal dynamic import build error), 8.2 (the second-render rule confirmed, modulepreload from the ssr require, window capture) and 20 (client before rsc). TASK-290, TASK-293, TASK-294, TASK-297 and TASK-309 each name the result they depend on.
<!-- SECTION:NOTES:END -->
