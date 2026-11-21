---
id: TASK-290
title: 'bundler: environment host, AppBuilder, EnvironmentManifest, define, inject and alias entries'
status: Done
assignee: []
created_date: '2026-10-24 01:30'
updated_date: '2026-11-21 12:26'
labels:
  - bundler
  - track-l
milestone: m-7
dependencies:
  - TASK-282
  - TASK-241
priority: medium
ordinal: 290000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
doc-2's @eserstack/bundler host section, shipped as the new `./host` subpath beside the existing backend API (additive in 5.x, doc-3 section 2):
- named environments, each one rolldown() call with platform, conditions, define, jsx, external and noExternal, input, output and codeSplitting; server-consumer environments default to noExternal: true, with a serverExternalPackages allow-list that fails when a listed package depends on react
- HostPlugin with the fixed extra-hook list (enforce, applyToEnvironment, config, configEnvironment, configResolved, buildApp, configureDevServer, hotUpdate)
- AppBuilder with ordered builds, write:false scan passes and shared state
- a per-environment EnvironmentManifest built in generateBundle
- generic define and inject, which laroux-server uses to supply the webpack global names (doc-3 section 2)
- opaque alias entries in the module map, `{ id, target }`, resolving to the same module and chunks, with no knowledge of holding (doc-3 section 8.2)
The bundler stays free of React and laroux; TASK-314's validator checks it. Use the L-S1 prototype as the reference.

L-S1 result (TASK-282): one rolldown() call per environment with `transform.define` and `transform.inject` supplied the webpack globals to rsdw's CommonJS builds on rolldown 1.2.14 and 1.3.1; getModuleInfo's importedIds and dynamicallyImportedIds in generateBundle are the per-environment graph the binding manifest needs; MODULE_LEVEL_DIRECTIVE logs for "use client" modules are filtered.

Plan key: L2a. Effort: large.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `@eserstack/bundler/host` builds the L-S1 fixture's four environments, and the existing backend API still passes its tests
- [x] #2 A test builds an alias entry and shows it resolves to the target's chunk without loading it twice
- [x] #3 A test shows serverExternalPackages fails for a package that depends on react
- [x] #4 The bundler README documents ./host, and the gate passes
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
#1 pkg/@eserstack/bundler/host (exported as ./host, publishConfig regenerated): createHost with named environments (one rolldown() call each: platform, conditions, alias, define, inject, jsx, external, noExternal, serverExternalPackages, input, output with codeSplitting), HostPlugin with the fixed extra-hook list and `this.environment` in every rolldown hook through a context proxy, the AppBuilder (build with write:false scan passes, manifest, shared), and an EnvironmentManifest per build (entries, chunks with imports, dynamic imports, css, assets and module ids, byModuleId, and the module graph from getModuleInfo). host.test.ts builds four environments (scan without writing, client, a server graph with its own condition, define and inject, and ssr) in buildApp order. The L-S1 fixture itself (react, rsdw and plugin-rsc are not repo dependencies) was built on the host in scratchpad/l-s1-host: same four passes on rolldown 1.3.1 in 140 ms, the manifest graphs equal the graphs the spike read in generateBundle, and served from a copy with no node_modules every HTTP, stream and Chromium check gave the L-S1 results. The existing backend API is untouched and its tests pass.
#2 resolveModuleMap resolves `{ id, module }` entries to the chunk that holds the module plus its static import closure, and `{ id, target }` aliases to the same module, file and chunks; module-map.test.ts shows the alias and its target import the same module record and the module's top-level code ran once. Aliases of aliases, unknown targets, missing modules and duplicate ids throw ModuleMapError.
#3 Server environments bundle every package by default; serverExternalPackages stay external and the build fails with HostConfigError when one is not installed or lists react in dependencies or peerDependencies (externals.test.ts); client environments refuse the option.
#4 README section "Environment Host" (environments, plugins and the hook table, buildApp, manifests and module maps); pnpm ok passes. configureDevServer and hotUpdate are typed for the dev server (TASK-311) and build() never calls them; their context types are a first cut TASK-311 may change. No CHANGELOG entry: additive changes reach it from the commit.
<!-- SECTION:NOTES:END -->
