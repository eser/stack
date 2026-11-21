---
id: decision-46
title: laroux package layout
date: '2026-10-23 20:35'
status: accepted
---

## Context

doc-2 proposed eight packages for laroux: bundler, laroux-rsc, laroux-dev, laroux-server, laroux, laroux-react, laroux-bundler and laroux-start. All TypeScript packages share one version, so a separate package buys no independent release cadence. dist/server/index.js is fully bundled, so a package boundary between the dev server and the production host does not keep dev dependencies out of production. @eserstack/bundler has one consumer, laroux-bundler. laroux-bundler mixes generic build code (css-processor, build-cache, chunk-manifest) with laroux-only code (route-scanner, route-generator, framework-plugin, server-action-transform, client-action-stub).

## Options

- Eight packages as in doc-2
- Three packages: @eserstack/laroux, @eserstack/laroux-server and @eserstack/bundler
- Two packages, with @eserstack/bundler folded into laroux-server/build/

## Decision

Three packages.

- @eserstack/laroux holds everything app code imports: `/config` (defineConfig and types), `/client` (Link, router, hydration, navigation, image) and `/rsc` (the Flight runtime vendored under `vendor/`, the server reference registry and action dispatch), plus `/rsc/transforms` for the "use client" and "use server" transforms. It takes today's laroux and laroux-react, the planned laroux-rsc, and server-action-transform and client-action-stub from laroux-bundler.
- @eserstack/laroux-server is the tool that builds and serves an app, published to npm as `laroux` with the `laroux` bin (decision-47). It holds `cli/`, `dev/`, `adapters/native` (route-scanner, route-generator and framework-plugin from laroux-bundler), `adapters/start` (the TanStack Start adapter, with the TanStack packages as optional peer dependencies) and `runtime/` (the fetch host bundled into dist/server/index.js). The FrameworkAdapter port lives here, because only the tool uses it.
- @eserstack/bundler stays free of React and laroux: rolldown environments (client, ssr, rsc), the plugin runner, CSS, chunk manifest, module map and build cache. It takes the generic parts of laroux-bundler.

laroux-bundler and laroux-react are removed, and laroux-rsc, laroux-dev and laroux-start are never created. Dependencies point one way: laroux-server depends on laroux and bundler, laroux has only react as a peer, and bundler depends on no laroux package. A validator fails when laroux-server/runtime/ imports from cli/ or dev/, or when bundler imports react or a laroux package.

## Decided by

The owner chose three packages on 2026-10-23.

## Blocks

Track L tasks TASK-280 to TASK-317 (doc-3). Supersedes the package split in doc-2's Summary and Components sections.

Plan key: `laroux-package-layout`

## Amended

decision-53 (2026-10-23) removes `adapters/start` and the optional TanStack peer dependencies from laroux-server.

2026-11-21 (TASK-289, doc-3 section 2, ADR 0007): `react` and `react-dom` are both peers of @eserstack/laroux on the same minor, because `/client` needs react-dom/client and `/ssr` needs react-dom/server, which throws under the react-server condition. The Flight runtime is not vendored: `react-server-dom-webpack` (~19.3.1) and `@vitejs/plugin-rsc` (~0.5.38, for `/transforms` only) are plain dependencies (decision-48, confirmed by L-S1). The subpaths of @eserstack/laroux are:

- App-facing: `/config` (defineConfig and the config types), `/rsc/server` (react-server only: request APIs, control signals, cache calls, `after`, `session`, `locale`, `Defer`, `islandContext`, `bindSealed`, `getActionResult`, `callAction`, `getActionContext`, the env server reader and React's taint APIs), `/actions` (isomorphic: defineAction, defineQuery, defineMiddleware, ActionError and the helpers), `/islands` (strategy constructors and types, StrategyHandler, the island props codec), `/client` (client-safe: Island, ClientOnly, Form, Link, the router and its hooks, the island client API, useLocale, the env client reader), `/server` (react-server only: composable fetch handlers) and `/guard` (guardActionRequest and its policy types).
- Framework-internal, imported only by generated entries: `/rsc` (reference table, dispatch, envelope, seal and keyring, request store, HostContext and port types), `/rsc/transforms` (pure transforms over plugin-rsc's), `/ssr` (Flight injection, zero-JS buffering, nonce threading, bot rendering, the partial-prerender stitcher), `/browser` (callServer, the call queue, tree commit, skew handling) and `/rsc/testing`.

Importing `/rsc/server`, `/server` or `/rsc` from a client graph, or `/ssr` or `/browser` from app code, is a build error. Two items of the original decision are gone: doc-3's `/client` list has no image entry (images are a bundler plugin), and there is no `vendor/` directory, since nothing is vendored.
