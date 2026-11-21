# laroux R1 platform: three packages on a rolldown host, for Node and Workers

## Status

Proposed on 2026-11-21. It records the platform choices of laroux R1: the
owner's decisions of 2026-10-23 and 2026-10-24 (decision-46 to decision-54,
decision-57 to decision-60) and what the spikes L-S1 to L-S7 (TASK-282 to
TASK-288) measured against them. The owner reads it before it is Accepted.
backlog doc-3 holds the full design; this record keeps the decisions and the
results they rest on. ADR 0008 covers the RSC runtime and server functions, ADR
0009 islands, server islands and prerendering.

## Context and Problem Statement

laroux today is the pipeline of the Deno years: `@eserstack/laroux-react` holds
the client bootstrap and the Flight protocol, `@eserstack/laroux-bundler` mixes
generic build code with route scanning and the action transforms, and
`@eserstack/laroux-server` serves the result. ADR 0005 moves the repository to
Node, and decision-54 sets the scope of the first release on the new design
(R1): React server functions on Flight, islands, server islands, prerendering
and partial prerendering, sessions, i18n routing, a typed env split, one error
hook and composable fetch handlers.

doc-2 planned eight packages, a vendored copy of React's Flight runtime and of
`@vitejs/plugin-rsc`'s transforms, a lockfile gate against Vite and webpack, a
Node-only output and a TanStack Start adapter. The owner revisited each of those
on 2026-10-23. The questions here are how laroux is packaged, what builds an app,
what the build writes, where it runs, and whether Vite or webpack may appear in
an app's tree. The spikes had to show that the answers work before any
implementation task starts.

## Decision Drivers

- All TypeScript packages share one version, so a package boundary buys no
  release cadence; it must earn its place by a dependency rule.
- App code imports one package. The tool that builds and serves an app is a
  second one, and the bundler stays free of React and laroux.
- React security patches reach apps through the package manager, not through a
  copy someone has to refresh.
- `dist/server/index.js` runs with no `node_modules`, so a deploy is a directory
  copy.
- Node and Cloudflare Workers from the first release (decision-52).
- HMR and Fast Refresh from the first release (decision-51).

## Considered Options

1. **Package layout.** Eight packages as in doc-2; three packages
   (`@eserstack/laroux`, `@eserstack/laroux-server`, `@eserstack/bundler`); two,
   with the bundler folded into laroux-server. The owner chose three
   (decision-46).
2. **React's Flight runtime and the RSC transforms.** Vendored copies under a
   lockfile gate that keeps Vite and webpack out; or plain dependencies with
   nothing checking for either. The owner chose plain dependencies, with
   vendoring only if the fully bundled server graphs break with them
   (decision-48).
3. **Build host.** Vite's environment API with `@vitejs/plugin-rsc`; or
   laroux's own environment host on plain rolldown, using only plugin-rsc's
   `/transforms`. The own host keeps Vite optional and the bundler generic.
4. **Deploy targets.** Node only, with Workers after a spike; or Node and Workers
   from the first release. The owner chose both (decision-52).
5. **TanStack Start.** A Start adapter in laroux-server, or only laroux's own
   framework. The owner dropped the adapter (decision-53, decision-50 amended).

## Decision Outcome

### Three packages

- `@eserstack/laroux` is what app code imports (decision-47). `react` and
  `react-dom` are peers on the same minor; react-dom is a peer because `/client`
  needs `react-dom/client` and `/ssr` needs `react-dom/server`, which throws
  under the react-server condition. App-facing subpaths: `/config`,
  `/rsc/server`, `/actions`, `/islands`, `/client`, `/server` and `/guard`.
  Framework-internal subpaths, imported only by generated entries: `/rsc`,
  `/rsc/transforms`, `/ssr`, `/browser` and `/rsc/testing`. The table is doc-3
  section 2, and decision-46 is amended with it.
- `@eserstack/laroux-server`, published as `laroux` with the `laroux` bin,
  holds `cli/`, `dev/`, `adapters/native` and `runtime/`, and owns the
  FrameworkAdapter port. `adapters/start` is gone.
- `@eserstack/bundler` holds rolldown environments, AppBuilder,
  EnvironmentManifest, define and inject, CSS, assets, env, fonts and images
  plugins and the build cache. Its module map gains opaque alias entries
  (`{ id: "<ref>~d", target: "<ref>" }`); it knows nothing about holding them.
- Dependencies point one way: laroux-server depends on laroux and bundler,
  laroux never imports bundler or laroux-server, bundler imports no React and no
  laroux package, and `laroux-server/runtime/` never imports `cli/` or `dev/`.
  TASK-314 adds the validator. `laroux-react` and `laroux-bundler` are
  deprecated for one 5.x minor and deleted in 6.0.0 (decision-58, TASK-317).

### Plain dependencies, nothing vendored

`react-server-dom-webpack` (~19.3.1) and `@vitejs/plugin-rsc` (~0.5.38, for
`/transforms` only) are plain dependencies of `@eserstack/laroux`, on a tilde
range of the newest React minor that passes the contract suite (decision-59).
L-S1 built the scan, client, rsc and ssr graphs, all server graphs fully
bundled, on rolldown 1.2.14 and on 1.3.1, the version the repository's bundler
locks. Hydration, the action round trip, no-JS forms, one React per graph,
modulepreload links flushed mid-stream and `node dist/server/index.js` from a
directory with no `node_modules` all passed in headless Chromium. So decision-48
holds and nothing is vendored.

Their required peers make pnpm and npm install Vite and webpack by default. On
top of react, react-dom and rolldown (7 packages, 26 MB), L-S1 measured 97
packages and 101 MB with pnpm's default `auto-install-peers`, and 24 packages and
34 MB with it off, where the build and every browser check still passed. laroux
imports neither. The `/transforms` declarations import `ESTree` from vite, so
laroux keeps vite as a devDependency for its own type check.

### A rolldown environment host

`@eserstack/bundler` hosts named environments, each one `rolldown()` call with
its platform, resolve conditions, define, JSX transform, externals, input and
output directory (doc-2, "@eserstack/bundler"). Server environments (ssr and
rsc) default to `noExternal: true`, so their output is self-contained with one
React per graph; a package on the `serverExternalPackages` allow-list fails the
build when it lists react as a dependency or peer. One plugin instance serves an
environment set, with `this.environment` in hook contexts, and raw rolldown
plugins pass through. Beyond rolldown's hooks the host supports a fixed list:
enforce, applyToEnvironment, config, configEnvironment, configResolved,
buildApp, configureDevServer (fetch-style) and hotUpdate. A hook is added only by
amending this ADR. An AppBuilder runs the builds in adapter order, scan passes
included, and each environment gets an EnvironmentManifest of entries, chunks,
CSS, assets and module ids.

`laroux build` runs the adapter's buildApp on that host, with every server graph
fully bundled:

1. rsc scan (no output): "use client" and "use server" modules, Defer children,
   Island children.
2. client: the browser entry, one dynamic entry per client reference, alias
   entries, server-reference stubs, CSS and the env split.
3. rsc: client-reference proxies, server-reference registration with hashed
   ids, the reference table, the binding manifest and the island manifest.
4. ssr: the real client modules and the consumer and assets manifests.
5. prerender, in a Node worker (ADR 0009).
6. finalize: critical CSS, precompression, the entries, `laroux-build-keys.json`,
   the client-chunk secret scan, kept assets and `dist/.laroux/build.json`.

The client pass runs before rsc because client-imported actions never enter the
rsc graph; the reference table and the binding manifest need the "use server"
modules that only client modules import (L-S1). A dynamic import with a
non-literal specifier in a server graph is a build error: rolldown leaves it as a
runtime import without a warning, and it fails in a self-contained `dist` (L-S1).
TypeScript and JSX are lowered with `rolldown/utils` before plugin-rsc's
transforms. The four passes of the L-S1 fixture took 125 to 150 ms in process.

### Output contract

- `dist/client`: hashed assets, plus the hashed files of earlier builds that
  `--keep-assets <n>` copies next to them, listed per build in
  `dist/client/_prev/index.json` (L-S7).
- `dist/server/entry.js`: `export default { fetch(request, env, ctx) }`, which
  the Workers runtime and any other fetch host call.
- `dist/server/index.js`: the Node host around `entry.js`, self-contained.
- `dist/server/laroux-build-keys.json`: every kid the build sealed or signed
  with (ADR 0008).
- `dist/.laroux/build.json`: the build record.

### The host

`laroux-server/runtime` builds one `HostContext` per request (env, bindings,
remote address, signal, waitUntil, keyring, cache, sessions, rate limiter, build
id) and never imports React; the generated rsc entry exports
`handle(request, hostCtx)` and `resolveBodyCap(request)` (doc-3 section 3). On
Node it keeps the repository's own `runtime.http` adapter: in L-S4 it matched
srvx 1.0.5 within noise on every streaming measure, including 500 concurrent
streams with a 500 ms boundary (958 rps on both). Both served a 250 KB static
file at about half the rate of a direct `node:http` pipe (about 5,300 against
11,500 rps), because of the Request and Response conversion, so the static layer
of TASK-308 may answer before it.

### Node and Cloudflare Workers

`laroux build --target workerd` writes the Worker bundle (rsdw's edge builds,
nodejs_compat), the wrangler config, `dist/client` for static assets and a
`_headers` file. L-S4 in `wrangler dev` found what the target must do:

- Static assets answer POST and PUT with 405 at any path that has a file, so a
  post to a prerendered page never reached the Worker. `run_worker_first` lists
  the framework paths (`_.rsc`, `_.query`, `_.island`, `/_laroux/`) and the
  prerendered paths whose HTML holds a server-action form; the Worker answers
  GET there through `env.ASSETS.fetch`, which still applies `_headers`.
- `not_found_handling` stays `none`; the other modes kept dynamic pages from the
  Worker.
- Prerendered pages are written as `<path>.html`, and `_headers` sets
  `text/x-component` on `_.rsc` files and a long immutable cache on `/assets/*`.
- AsyncLocalStorage works on workerd with no explicit context: 200 concurrent
  requests each read their own cookie and nonce (SA5).
- The ajan bridge runs there as the wasi-profile reactor imported as a Wasm
  module (decision-45 amended, TASK-318). The first request in a fresh isolate
  took 53 to 60 ms and later ones 3 ms; the Worker with the reactor is 2.41 MiB
  gzip, under the 3 MB free-plan limit. JSPI works on workerd, so the network
  names can run; `node:fs` sees only `/bundle` and `/tmp`, so the fs names keep
  their typed error.

Workers apps use the Node dev server; workerd is covered by
`laroux preview --target workerd` and by CI.

### Dev server

HMR runs on rolldown's DevEngine with a DevRuntime that implements
`import.meta.hot` and React Fast Refresh (decision-51). L-S5 kept component state
across a "use client" edit (DOM updated 47 to 49 ms after the write) and a server
component edit (247 to 264 ms), so the decision-51 fallback is not needed. The
server runner is a worker thread per generation: 200 edits gave p50 276 ms and
p95 309 ms with each worker's heap flat at 14 MB, where `import(?v=)` and a
ModuleRunner kept every old generation alive (heap to 1.5 GB and 1.1 GB) and
tripped the request store's single-instance check. The server builds run in a
child process the dev server replaces, because in-process rebuilds grew RSS from
151 MB to 1,959 MB over 600 builds and gave nothing back. doc-3 section 18 has
the DevEngine setup.

## Consequences

- An app gets React patches through its package manager, and laroux carries no
  copy to refresh.
- An app installs Vite and webpack it never runs unless it turns off
  `auto-install-peers`; the laroux README says how and what it saves.
- The bundler has one generic environment host that a second framework could
  use; laroux-specific behavior lives in laroux-server's adapter.
- A deploy is a directory copy on Node and a wrangler config on Workers. The
  Workers target carries routing and header rules that a static host would not
  need, and the ajan reactor takes most of the free-plan size budget.
- Dynamic imports in server code must use literal specifiers.
- Static files cost a Request and Response conversion unless TASK-308 answers
  them earlier.
- workerd has no dev server in R1; parity with Astro's workerd dev stays worse.
- Two pipelines exist side by side for one 5.x minor.

## Links

- backlog doc-3: the R1 design, sections 2, 3, 18, 19 and 20.
- backlog doc-2: the bundler host and the request pipeline background.
- decision-45, decision-46 to decision-54, decision-57 to decision-60.
- TASK-282 (L-S1), TASK-285 (L-S4), TASK-286 (L-S5), TASK-288 (L-S7): the spike
  results cited here.
- ADR 0005, `0005-leave-deno-for-node-and-go.md`: the move to Node.
- ADR 0008, `0008-laroux-r1-rsc-runtime-and-server-functions.md`.
- ADR 0009, `0009-laroux-r1-islands-server-islands-and-prerendering.md`.
