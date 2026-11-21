---
id: TASK-294
title: 'laroux: /rsc/transforms for directives, ids, inline sealing, island aliases and Defer registration'
status: Done
assignee: []
created_date: '2026-10-24 01:30'
updated_date: '2026-11-21 17:13'
labels:
  - laroux
  - track-l
milestone: m-7
dependencies:
  - TASK-282
  - TASK-241
priority: medium
ordinal: 294000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
doc-3 sections 6.1, 7.1, 8.2 and 9. Pure transforms in `/rsc/transforms`, built on @vitejs/plugin-rsc's /transforms as a dependency (decision-48), or on a vendored copy with MIT attribution if L-S1 requires it:
- directive detection that handles `export { a as b }`, re-exports, destructured and type-only exports, and the build errors of section 7.1
- ids with the flags byte and the salt rules; named inline ids
- inline "use server": hoisting, `$$hoist.bind(null, $$laroux_seal(...))` at the use site and `$$laroux_unseal` at the top of the hoisted function
- client and ssr stubs through createServerReference
- transform (i): direct client children of a non-load Island become alias references, using a resolveDirective callback
- transform (iii): Defer child registration with its owning segment and declared search params, and the Defer build errors
- the server-only and client-only import checks of section 2
Each transform takes its callbacks as parameters; laroux-server/adapters/native supplies them.

New subpaths ship beside the existing laroux exports (additive in 5.x). Rules: javascript-practices, frontend-practices, security-practices where the section touches input, keys or output.

L-S1 result (TASK-282): plugin-rsc 0.5.39's /transforms work as a plain dependency on code lowered by transformSync, type-only and destructured exports included, so nothing is vendored; hoisted functions are named `$$hoist_<n>_<name>`, so named inline ids take the enclosing export from meta.valueNode; the WebCrypto seal is a Promise bound argument that Flight and Fizz carry; package modules hash `<package>/<path>` (doc-3 6.1).

Plan key: L4b. Effort: large.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Fixture tests cover every export shape, every build error, id stability across builds and the flags-byte change
- [x] #2 A test inserts an inline action above another and the second keeps its id
- [x] #3 Transform (i) aliases only when `when` is not statically load(), falls back with a warning when resolution fails, and leaves a reference passed as a prop value alone
- [x] #4 The laroux README documents the new API with examples, and the gate passes
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Dependencies (owner-approved): @vitejs/plugin-rsc ^0.5.39 for its /transforms, with its vite peer marked optional through packageExtensions in pnpm-workspace.yaml (10 packages added, no vite or webpack), and rolldown ^1.3.1 as a devDependency for the tests' parser and TypeScript lowering (no packages added). vite is not a devDependency: plugin-rsc's `ESTree` types resolve to any under skipLibCheck, and laroux declares its own AST type.
#1 pkg/@eserstack/laroux/rsc/transforms: analyzeModule, transformServerModule, transformServerReferenceStubs, transformInlineServerFunctions, transformClientModule, transformIslandAliases, transformDeferRegistrations, checkModuleImports and the id functions. Fixture tests lower and parse with rolldown/utils and cover function, arrow, renamed, re-exported, destructured, default, type-only, defineAction and defineQuery (direct and through a namespace) exports; every TransformError code (BOTH_DIRECTIVES, EXPORT_ALL, NOT_A_FUNCTION for values, sync functions, classes and objects, INLINE_SERVER_IN_CLIENT, NON_LITERAL_OPTION, DUPLICATE_INLINE_NAME, the four import errors, DEFER_CHILD, DEFER_SLOT, DEFER_OPTION, RESERVED_NAME); the same ids in another build and checkout and for a package module in a flat and a pnpm layout; and a client-visible option change that changes only the flags byte.
#1 Ids are async (WebCrypto SHA-256), so the module transforms scan the exports first and the inline transform runs plugin-rsc's hoist twice: once to find the functions and their captures, once to write the ids. Client reference ids use the kind `client` and the export name `*`, as L-S1 did; doc-3 6.1 names only `action` and `island`.
#2 inline-server-functions.test.ts inserts a named and an anonymous inline action above `rename` and `refresh`: both keep their ids. An anonymous function hashes its hoisted name with the ordinal, its id shifts, and the transform warns ANONYMOUS_INLINE_ID (the L-S5 finding; the render-generation 409 check is TASK-311's).
#3 transformIslandAliases aliases the direct client children of an Island whose `when` is absent with a non-load default, not a call, or a call of anything but `/islands` load(), and of every ClientOnly; it leaves `when={load()}`, server children, local elements and components passed as prop values (fallback, panel) alone, and an unresolved child loads eagerly with ISLAND_ALIAS_UNRESOLVED. Alias ids go to the Island in `$$larouxAliases`, one import per module export, after a "use client" prologue.
#3 transformDeferRegistrations registers the child (an imported server component or an exported component of the module) with the given segment and literal searchParams, adds `$$larouxIslandId`, and fails on a missing, repeated, text, client, unresolved, intrinsic or non-exported child, on children or element props of the child, and on non-literal searchParams, mode, props or bind.
#4 README: an RSC Transforms section with an example and the API table, marked experimental until R1. `pnpm ok` passes.
Open for the owner: the accepted values of `bound` are taken as "plain" and "sealed" (doc-3 7.2 names the option only); the transforms return no source maps yet.
<!-- SECTION:NOTES:END -->
