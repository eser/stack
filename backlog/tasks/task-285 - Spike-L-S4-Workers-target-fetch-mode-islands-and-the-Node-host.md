---
id: TASK-285
title: 'Spike L-S4: Workers target, fetch-mode islands and the Node host'
status: Done
assignee: []
created_date: '2026-10-24 01:30'
updated_date: '2026-11-21 01:45'
labels:
  - laroux
  - spike
  - track-l
milestone: m-7
dependencies:
  - TASK-189
priority: high
ordinal: 285000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
doc-3 section 22, spikes S12, S-I8, SA5, S-I6 and S9, plus the KV session driver.
- S12 and S-I8: build the L-S1 app's fetch entry for workerd with nodejs_compat and the rsdw edge builds, serve dist/client through Workers static assets, run it in `wrangler dev`, deploy nothing. Check POST routing past static assets for `_.rsc`, `_.query`, `_.island` and `/_laroux/`, the content type of prerendered `_.rsc` assets, the `_headers` path for CSP hashes, build-time Node prerender for a workerd target, and Cache API behavior (custom domain only, so mock it in CI and record the documented limits).
- SA5: AsyncLocalStorage on workerd across Suspense flushes and streaming action results, and the single-instance check with a doubled install.
- S-I6: fetch-mode islands on Node and workerd: signed and sealed tokens, segment-bound URLs shared across pages, preload reuse by createFromFetch, the 2048-character POST fallback, public-scope throws, Cache-Tag through a CDN-like proxy on Node, the 409 path with the reload guard, and proxy.ts on `<segment>/_.island`.
- S9: autocannon against runtime.http with per-chunk-flush compression and file-handle static serving, compared with srvx 1.0.5: first-shell-byte time, throughput, memory at 500 concurrent streams.
- Sessions: a KV-backed driver in `wrangler dev` with a local KV namespace, and the sealed-cookie driver on both targets.
- The ajan reactor on workerd (decision-45, amended 2026-10-24): import the wasi-profile reactor into the Worker bundle as a Wasm module and run it on the plain WASI shim; confirm that Workers refuse to compile Wasm from bytes at runtime; record the first-call time in a fresh isolate, memory after 10k calls and the bundle's compressed size; check whether nodejs_compat's virtual filesystem can back a preopen for the fs names.

Run everything in the scratchpad on the pinned Node 26 minor; nothing lands in the repo. Record the results in this task's notes and update doc-3 where they change the design. Gates: TASK-298, TASK-302, TASK-308, TASK-312, TASK-318.

Plan key: L-S4. Effort: medium.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 S12 and S-I8 results are recorded, including whether Worker-first routing is needed for the framework paths
- [x] #2 SA5 says whether request APIs work through AsyncLocalStorage on workerd or need an explicit context
- [x] #3 S-I6 results are recorded on both targets, and the token format and URL layout are confirmed or changed
- [x] #4 S9 records the measurements and whether laroux-server keeps the in-repo adapter
- [x] #5 The KV and cookie session drivers are shown working in `wrangler dev`
- [x] #6 The reactor runs in `wrangler dev`, and its load time, memory and bundle size are recorded
- [x] #7 doc-3 is updated where a result changes the design, and every gated task names the result it depends on
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Setup: the L-S3 prototype extended with fetch-mode Defer (tokens on an HKDF keyring, the c1 props codec, the island endpoint, DeferBoundary), sessions with memory, cookie and cloudflare-kv drivers, a single-instance request store and a TARGET=workerd build (rsdw and react-dom edge builds, platform neutral, `node:*` external); rolldown 1.2.14, react, react-dom and react-server-dom-webpack 19.3.1, @vitejs/plugin-rsc 0.5.39, wrangler 4.166.0 (workerd 1.20261119.1) with `wrangler dev --local` and a local KV namespace, compatibility date 2026-11-01, Playwright 1.65.1 with Chromium 159 and WebKit 27.2, autocannon 8.0.0, srvx 1.0.5. Every suite ran on Node 26.12.0; the Node-target suites, the workerd build and its prerender also ran on the pinned 26.13.1, and the HTTP suites on rolldown 1.3.1, with the same results. Firefox does not start on this macOS (TASK-283), so no Firefox check ran. Nothing was deployed and no Cloudflare account was used. Code: the session scratchpad l-s4 (test-*.mjs, bench-*.mjs, reactor/) and l-s4-131; nothing landed in the repo.
#1 S12 routing in `wrangler dev`, assets first (the default): a prerendered `/si3` and its `/si3/_.rsc` came from static assets, and POST or PUT at either got 405 from them, so an action post or a no-JS form post to a prerendered page never reached the Worker. Paths with no file (`_.query`, `_.island`, `/_laroux/`, dynamic pages, unknown paths) reached the Worker. Worker-first routing is needed: `run_worker_first` with `/*/_.rsc`, `/_.rsc`, `/*/_.query/*`, `/*/_.island/*` and `/_laroux/*` sent every framework path to the Worker at any depth, and the Worker answers GET and HEAD there through `env.ASSETS.fetch`, which applies `_headers`. A no-JS post to a prerendered page still got 405 until its path was worker-first too (tested with `["/*", "!/assets/*"]`), so the build adds the prerendered paths that hold a server-action form.
#1 `not_found_handling`: with `404-page` a navigation to a dynamic page got the 404 page, and with a `run_worker_first` list fetches got it too; with `single-page-application` navigations got `index.html`. Either way dynamic pages never reached the Worker, so the target keeps `none`.
#1 Prerendered files: `/path/index.html` makes assets answer `/path` with a 307 to `/path/`, where the `_headers` rule for `/path` no longer matches, so pages are written as `/path.html` (200 at `/path` with the headers). A prerendered `_.rsc` asset had no Content-Type until `_headers` set `text/x-component`. Hashed assets came with `public, max-age=0, must-revalidate`, so `_headers` adds the long immutable policy for `/assets/*`. `/_headers` itself answers 404.
#1 Build-time prerender: the workerd build imported and rendered on Node (1.0-1.6 s for three pages), with the Defer resolving to fetch mode. Its CSP: under hashes and `'strict-dynamic'`, Chromium blocked the parser-inserted `<script type="module" src>`, the `<link rel="modulepreload">` links and an `import()` from a hashed inline module. A hashed classic inline script that appends the modulepreload links and a `<script type="module">` element worked. In Chromium and WebKit the prerendered page and a dynamic page each had zero CSP violations and zero console errors and hydrated: a counter click, and an action round trip through the Worker. `script-src 'self'` plus the hashes also worked.
#1 Cache API in `wrangler dev`: `caches.default` stored and matched a public response with its Cache-Tag, deleted it, and skipped a Set-Cookie response without an error. On Cloudflare it works on custom domains only and purges one data center per delete (doc-3 11), so CI uses this Miniflare cache as the mock. Wrangler vars reached both the Worker env and `process.env` under nodejs_compat.
#2 SA5: request APIs work through AsyncLocalStorage on workerd, with no explicit context. 200 concurrent GETs with distinct cookies, on workerd and on Node, each read their own cookie and CSP nonce in five Suspense boundaries that resolved 0 to 300 ms later, plus one inside a boundary with a client component. 200 concurrent action calls each got their own cookie in the immediate value, in a promise resolved after a 100 ms timer and in two async-iterator yields after timers. The ssr graph's modulepreload links carried the request's nonce. On workerd, one page in a batch came without its three modulepreload links in 3 runs (once at 50 requests right after a build, twice at 200 on a cold isolate) and in none of 5 other runs, never on Node; the bootstrap still imports the modules, so only the preload is lost (TASK-300 input).
#2 Doubled install: a second copy of the request store, from another path, throws `laroux: @eserstack/laroux is loaded twice` when its module evaluates. On both targets that happened at the first request to the route that reaches the copy (500), while the other routes kept answering, not at startup. Without the check, the second copy found no store, the segment client-rendered empty and the page answered 200, logging only `no request store`. So the build also fails on two copies of the runtime in a server graph (doc-3 3.1).
#3 S-I6 on Node and workerd, the same results on both. URLs `<segment>/_.island/<id>?t=<token>`: the layout island had one URL on `/shop/a` and `/shop/b` and across renders, and the page HTML's preload matched the Flight payload. A sealed token changed per render. Signed `v1.<kid>.c1.<tags>.<payload>.<mac>` is confirmed. Sealed is `v1s.<kid>.c1.<tags>.<iv+ciphertext>`, with the fields as additional data. The cache policy (scope, maxAge, swr) moved into the authenticated payload, since the endpoint needs the scope before it renders.
#3 Endpoint answers: public 200 with `public, max-age=60, stale-while-revalidate=300`, `Cache-Tag: reviews:42` and `Surrogate-Key`; private 200 `private, no-store`. A public island that read cookies() got 500 with a digest; the endpoint renders the island's Flight in full before it sends the status. Tampered payload or tags, a garbage token and a sealed token at another id got 400; unknown kid or codec c0 got 409; the wrong segment and an unknown id got 404; PUT got 405. The `/shop` proxy.ts ran for the island and its 403 stopped it before the render.
#3 Key rotation: with the new kid first and the old kid kept, old tokens answered 200; with the old kid retired, 409. Long props: a 3000-character prop gave a 4157-character URL, served by GET on Node and in `wrangler dev` and by the POST fallback with the token as `text/plain`.
#3 In the browsers, both targets, a cookie set: every island rendered, a client component inside one hydrated and counted a click, the sealed island read the cookie, the long one went by POST, and the failing one showed its fallback with `data-island-failed="500"`. Chromium reused `<link rel="preload" as="fetch" crossorigin="anonymous">` for `fetch(url, { credentials: "same-origin" })`: one request per island, also after navigating to `/shop/b`. WebKit sent two in every shape tried (anonymous, none, use-credentials, omit, with no-store, public or private cacheable responses); an early fetch from the pre-hydration script is the untested way to save the second. The 409 guard: one reload, then content (409 on the first load only) or the fallback with `data-island-failed="409"` (409 every time), never a second reload, in both browsers.
#3 CDN-like proxy on Node (stores public GETs with a max-age and no Set-Cookie, purges by Cache-Tag): the public island was stored, hit twice (once with a cookie) with one render, and missed after the purge. The private island, the failing public one and a Set-Cookie response were never stored.
#4 S9 with autocannon 8 on one M4 Max, client and server on the same machine. Three Node hosts serve the same handler: runtime.http (the standards cross-runtime Node adapter, loaded from TS source), srvx 1.0.5, and node:http with a direct pipe. The fetch-level host part is shared: gzip that flushes after every chunk, and static files from file handles. Each host started fresh and ran twice:
#4 A page with a 300 ms boundary (c=100) gave 325 rps on all three (latency-bound). A timer-free page (c=50) gave 6498 rps gzip / 10628 plain on runtime.http, 6227 / 10397 on srvx and 8013 / 10192 on node:http, with p99 9-12 ms everywhere.
#4 A 250 KB static file: 5337-5569 rps on runtime.http, 5116-5205 on srvx and 11410-11689 on node:http's direct `fs.createReadStream` pipe; with gzip 837 / 812-850 / 787-797.
#4 500 concurrent streams of a page with a 500 ms boundary, 12 s: 958 rps on all three; p50/p99 503-506/622-626 ms, 503-504/611-619 ms and 504-507/567-598 ms; peak RSS 637-787 MB, 740-754 MB and 632-686 MB, from idle 93-96, 54 and 53 MB (runtime.http's idle includes type-stripping its TS sources). First shell byte through gzip: p50 1-2 ms, p90 1-4 ms on all three, so the per-chunk flush works on each.
#4 Decision: laroux-server keeps the in-repo adapter, since runtime.http equals srvx within noise on every streaming measure. Both halve static throughput against a direct node:http pipe, because of the Request and Response conversion, so TASK-308's static layer may answer before that conversion.
#5 Sessions in `wrangler dev`, cloudflare-kv with a local namespace and the cookie driver: the first read set no cookie. set wrote a 43-character id cookie (KV) or a 203-character sealed cookie, and a read gave Date, Map and BigInt back in a null-prototype object. regenerate gave a new id and the KV entry of the old one was gone. A forged cookie read as no session, and destroy cleared the cookie with `Max-Age=0`. On Node the memory and cookie drivers gave the same results.
#5 The cookie driver cannot revoke: the cookie from before regenerate and the destroyed cookie both still decoded (doc-3 12). KV refused `expirationTtl: 30` (`Invalid expiration_ttl of 30. Expiration TTL must be at least 60.`) and took 60, so the driver raises short TTLs to 60.
#6 Reactor: the wasi profile built from the repo into the scratchpad (8.8 MB, `GOOS=wasip1 -buildmode=c-shared -tags eserajan_wasi`), imported as a CompiledWasm module and loaded through `createReactorHostFrom` on the repo's WasiShim. workerd refused `WebAssembly.compile`, `new WebAssembly.Module` and `WebAssembly.instantiate` on bytes with `Wasm code generation disallowed by embedder`. Handshake: 5.1.0, profile wasi, 59 names.
#6 Five formatEncode and cryptoHash fixtures gave the same answers as the reactor and the native library (`backend: native`) on Node; the SHA-256 also matches shasum. First request in three fresh isolates: 53-60 ms, covering instantiation, the Go runtime start, the handshake and five calls; later requests 3 ms. A V8 compile of the module on Node takes 2-6 ms, being lazy.
#6 Memory: linear memory went from 7.0 MiB to 10.8 MiB over the first 10k calls (0.22 s) and stayed there through 80k, with one instance; the workerd process grew by about 16 MB over the first 10k calls and 2.7 MB over the next 60k.
#6 Size: the reactor Worker is 0.02 MiB of loader plus 8.40 MiB of module (2.22 MiB gzip, 1.61 MiB brotli). With the app's server modules (0.78 MiB, 0.18 MiB gzip) the Worker is 2.41 MiB gzip, under the documented 3 MB free and 10 MB paid compressed limits.
#6 fs and JSPI: `node:fs` sees `/bundle` (read-only, the Worker's modules) and a writable `/tmp`, never the project's files. `node:wasi` imports, but its WASI constructor throws `The WASI method is not implemented`. So no preopen can back the fs names, which keep the typed error; `configReadDotenvFile` on the shim answers `Not implemented on wasip1`. workerd has `WebAssembly.Suspending` and `promising`, and httpRequest through the host fetch import reached a local server (200).
#7 doc-3:
- 3.1: ALS on workerd, and the doubled-install check, which fires when the second copy loads, plus a build check.
- 3.2: on Workers, assets answer POST with 405.
- 9: confirmed tokens and URLs, the sealed format, the policy in the payload, the buffered render, proxy.ts, the client and preload results, the 409 guard, the CDN results.
- 12: the drivers checked, cookie revocation, the KV TTL floor.
- 17: the prerendered bootstrap under hashes.
- 19: Worker-first routes, `not_found_handling`, `<path>.html`, `_headers` content types and cache, env and process.env, the Cache API, the reactor results.
- 23: cacheable server fragments confirmed.
TASK-298, TASK-302, TASK-308, TASK-312 and TASK-318 each name the result they depend on.
<!-- SECTION:NOTES:END -->
