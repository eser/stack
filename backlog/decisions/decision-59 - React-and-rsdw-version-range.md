---
id: decision-59
title: React and rsdw version range
date: '2026-10-24 02:30'
status: accepted
---

## Context

@eserstack/laroux runs React's Flight runtime (react-server-dom, rsdw) and has react and react-dom as peers (decision-48, doc-3 section 2). rsdw must run with the exact react and react-dom version it was built for. On 2026-10-24 react, react-dom and rsdw are all at 19.3.1 on npm, and @vitejs/plugin-rsc is at 0.5.38.

Amended 2026-11-22 (TASK-293): the Flight runtime comes from the copy @vitejs/plugin-rsc vendors in `dist/vendor/react-server-dom` (19.3.1 in plugin-rsc 0.5.39), not from the npm react-server-dom-webpack package, which requires webpack as a peer and installs neo-async, acorn-loose and webpack-sources. The owner chose the vendored copy so that laroux adds no package and bundles with rolldown only.

## Options

- A tilde range on rsdw, with a startup same-version check and a CI canary on each React patch
- An exact pin, which needs a laroux release for every React patch

## Decision

A tilde range that starts at the newest stable release and keeps up with React:
- @vitejs/plugin-rsc uses a tilde range on the newest stable version when the task that adds it starts (~0.5.39 on 2026-11-22). Its range pins the vendored rsdw, so the react and react-dom peers (~19.3.1) start at the version it vendors, and a plugin-rsc bump that vendors a new React moves them with it.
- Every laroux release requires the newest React minor that passes the React contract suite (doc-3 section 21). A new React minor gets a bump task the week it ships, and the floor moves to it once the suite passes; laroux never supports a React minor older than the one before the newest.
- A startup check refuses to run when react, react-dom and the vendored rsdw report different versions (`assertReactVersions`; the build reads the rsdw version from plugin-rsc's vendored package.json with `readFlightVersion`).
- A scheduled CI job runs the contract suite and the conformance fixtures against react@latest and react@canary. A failure on latest is a bug; a failure on canary is an early warning.
- The recipes (TASK-316) pin the newest versions.

## Decided by

The owner chose the tilde range on 2026-10-24 and asked that laroux stay close to the current React release (doc-3 section 25, question 4). On 2026-11-22 the owner chose the Flight runtime plugin-rsc vendors over the npm react-server-dom-webpack package (TASK-293).

## Blocks

TASK-282 (L-S1), TASK-293 (L4a), TASK-315 (L6b), TASK-316 (L7)

Plan key: `laroux-react-range`
