# laroux R1 islands, server islands and prerendering in one React root

## Status

Proposed on 2026-11-21, after the spikes L-S1 to L-S7 (TASK-282 to TASK-288).
The owner reads it before it is Accepted. Firefox checks did not run in any
spike, because Playwright's Firefox 159 build does not start on macOS 27; the
browser results below are Chromium 159 and WebKit 27.2.

ADR 0007 records the packages, the build and the targets; ADR 0008 records the
RSC runtime and server functions. backlog doc-3 sections 8 to 10 hold the full
design.

## Context and Problem Statement

decision-54 puts four things in R1 that decide how much JavaScript a page costs
and how much of it can be cached: client islands that hydrate on a strategy,
server islands (`<Defer>`) in stream and fetch mode, static prerendering and
partial prerendering. Astro builds islands as separate roots with their own
props; standard RSC hydrates every client component with one root at once.
laroux wants islands with Flight's semantics: one tree, shared context, actions
that refresh the page, and server components inside islands.

The questions are how an island stays dehydrated inside one root and still
receives updates, how its code is held back, how a page with no counted client
code ships none, what a server island's URL and token are, and what partial
prerendering can promise on Node and workerd.

## Decision Drivers

- One React root and one Flight tree, so context, actions and navigation work
  across islands as in standard RSC.
- No code downloaded for an island before its strategy fires.
- A page with no counted client reference ships no React.
- Server island URLs are stable and cacheable; their props cannot be forged.
- The same results on Node and workerd.

## Considered Options

1. **Island model.** A separate React root per island with serialized props
   (Astro's model); a server Island holding a nested Flight model per island
   (the actions design); or one root where each island is a Suspense boundary
   held by a gate (the islands design). The single root keeps context and the
   action tree; the nested-model design is dropped.
2. **Server island tokens.** A deterministic SIV construction (the actions
   design); or a signed token by default and a sealed one on request.
3. **Server island props.** React's encodeReply; or a laroux-owned, versioned
   codec. encodeReply changes with React, which would invalidate cached tokens on
   an upgrade.
4. **Partial prerendering.** Leave it for phase 2; or ship it in R1 on rsdw's
   Flight prerender and react-dom's resume (decision-54).
5. **Static never() islands (S-I11).** Ship a mode that drops a never() island's
   Flight copy in R1, or keep it for phase 2.

## Decision Outcome

### One root, a gate per island

hydrateRoot runs once on the document from inline Flight. `<Island>` renders
`<laroux-island>` (display: contents from a nonce'd stylesheet) around a
Suspense boundary whose Gate suspends on a gate promise, so React keeps the
server HTML dehydrated until a strategy opens the gate. A still-pending Gate
that renders a second time opens its gate. L-S1 found that rule required: without
it, an action's tree refresh never committed while an interaction island was
closed, and nothing reported it. L-S3 (S-I2) confirmed it for a context change,
new props, a navigation and an action refresh, in and out of transitions; without
it every transition update stalled. Once React is attached, any event on a closed
island makes React try to hydrate it, so never(), visible() and idle() islands
hydrate on their first interaction (L-S3); the docs say never() means no
strategy opens the island, not that it never hydrates.

Strategies are JSON-safe data: load, idle, visible, media, interaction, signal,
only, never, any and custom. Interaction listeners sit on window in the capture
phase, because React's root listener stops propagation of an event that targets
a dehydrated boundary (L-S1). Click is a default interaction event: a click with
no pointer or key event before it was lost otherwise (L-S3). Events inside an
island that has not committed are replayed on their target once it commits;
every S-I3 case handled its event once, and targets with a native activation
(links, inputs, labels) are left alone. visible() observes the marker's first
box-generating descendants, since an IntersectionObserver on a display: contents
element never reported it intersecting.

The marker stays `<laroux-island>`, with an `as` prop for tbody, thead, tfoot,
tr and optgroup: inside a table section the parser moves the custom element out
of the table and the row is lost (L-S3, S-I10).

### Code deferral

Transform (i) rewrites the direct client children of an Island whose `when` is
not statically `load()` into alias references `<ref>~d`, which bundler alias
entries resolve to the same module. The browser loader holds alias chunks until
a gate or prefetch releases them, and SSR emits no modulepreload for aliases.
In L-S1 no chunk was requested before the trigger, a held alias blocked only its
own lazy element, and resolution worked through barrels and package exports.
laroux emits the other modulepreload links itself from the ssr require, through
`ReactDOM.preloadModule` with the request's nonce, because rsdw-webpack's own
hint preinits a classic script that cannot load an ES module chunk.

When a serial action starts, the client releases the held chunks of islands on
retained layouts, so a refresh does not wait on the network: with a 600 ms action
and 600 ms chunks the commit came at 0.64 s, against 1.24 s when released on the
response (L-S3).

### Zero-JS pages

`js: "auto"` stays the default: a page ships React, the router, inline Flight and
the bootstrap only when SSR resolves a counted client reference. Framework
references (Island, Gate, ClientOnly, stream-mode DeferBoundary, aliases under
never()) do not count. In L-S3 (S-I5) pages with only server content, only
never() islands or only islands without client children shipped no React and no
inline Flight. `js: "none"` makes a counted reference an error.

### The SSR stream

Four rules from L-S3 (doc-3 section 8.5): inline Flight goes in one macrotask
after a Fizz flush, never after each chunk, because Fizz splits a flush inside
tags; SSR reads the first Flight burst and lets the client parse it before Fizz
starts, which took the 5,000-element test page from 618 segment reveal scripts
to none; Fizz renders with `progressiveChunkSize: Infinity`, so a completed
boundary is never outlined behind a script; and the ssr entry imports every
client module at startup.

### Server islands

`<Defer mode="auto">` is stream on dynamic routes and for bots, and fetch on
prerendered routes and in partial preludes. Fetch mode requests
`<segment>/_.island/<id>?t=<token>`; a layout-level Defer has one URL on every
page. Tokens are signed by default (`v1.<kid>.c1.<tags>.<payload>.<mac>`, HMAC
under `island-sign`), so the same props give the same URL, and props are
readable; `props: "sealed"` uses AES-GCM (`v1s.<kid>.c1.<tags>.<iv+ciphertext>`)
and is confidential, with a URL stable only in cached shells. The cache policy
rides inside the authenticated payload, because the endpoint needs the scope
before it renders (L-S4, S-I6). The endpoint renders the island's Flight in full
before it sends the status, so a failing public island answers 500 with a
digest. L-S4 gave the same results on Node and workerd, including the owning
segment's proxy.ts, the POST fallback above 2,048 URL characters, the one-reload
409 guard and a purge by Cache-Tag through a CDN-like proxy.

The props codec is laroux's and versioned. c1 is frozen by L-S7: UTF-8 JSON of at
most 64 KiB, tags for undefined, special numbers including -0, BigInt, Date, URL,
Map, Set and typed arrays, depth 32 and 10,000 nodes, CodecError only. Property
tests found gaps in the prototype (-0, typed arrays, holes, invalid Dates,
non-CodecError throws, a UTF-16 size count and a budget that skipped entries);
the frozen codec passed 200,000 runs per property with a worst decode of 3.5 ms.
The decoder runs only after the MAC or AEAD check and builds null-prototype
objects.

### Prerendering

`prerender: true` writes HTML and `_.rsc` per route and staticParams entry in a
Node worker after the ssr build; on Workers they are `<path>.html` assets
(ADR 0007).

`prerender: "partial"` ships in R1. L-S6 (S-I7) ran it on Node and in
`wrangler dev`: the build runs Flight prerender with dynamic APIs postponed, then
Fizz prerender of the halted rows on a stream it keeps open, and aborts each
render once Node reports no resource beyond a baseline for three turns. A request
writes the prelude at once, renders Flight in full (rsdw 19.3.1 has no Flight
resume) and continues with react-dom's resume. Every request gets its own copy of
the postponed state, because resume consumes it. A dynamic API outside every
Suspense is a build error naming the API and component. The first static byte
came at 0.8 ms on Node against 41.7 ms for the same page rendered dynamically.
Holes wait for uncached static data (a 10 ms hole behind 300 ms of static data
came at 302 ms, and at 12 ms with the data cached), so the docs send partial
routes' static reads through `cached()` and the build warns above 50 ms. The
static part is build-time data: changed data after the build costs one hydration
mismatch and a client render of the page segment. On Workers the records are
bundled per route within 64 KB gzip and 256 KB in all, with the rest under
`/_laroux/ppr/` assets.

## Consequences

- Context, actions and navigation behave across islands as in standard RSC, and
  an action refresh reaches dehydrated islands.
- An interaction hydrates any island it touches, whatever its strategy.
- A content-heavy page carries its content twice, as HTML and as inline Flight:
  on the L-S3 article page laroux sent 39.1 KB of gzipped HTML against Astro
  7.4.13's 16.4 KB, and at 20x CPU the island hydrated at 1.51 s against 1.32 s.
  never() saves hydration work but not the Flight copy. S-I11 stays in phase 2
  and the docs state the trade-off.
- Server island URLs are cacheable at a CDN, and signed props are readable by
  anyone with the URL.
- WebKit fetched each fetch-mode island twice in every preload shape L-S4 tried;
  an early fetch from the pre-hydration script is untried.
- Partial routes always reach the server and re-render Flight in full, so their
  CPU cost stays close to a dynamic route's (7.7 against 11.0 ms on the large
  L-S6 page) and holes depend on cached static data.
- The gate rules and the stream rules depend on react-dom 19.3.1 internals; the
  S-I2 tests run on every React bump (decision-59).

## Links

- backlog doc-3: sections 8, 9, 10 and 23.
- decision-54, decision-59.
- TASK-282 (L-S1), TASK-284 (L-S3), TASK-285 (L-S4), TASK-287 (L-S6) and
  TASK-288 (L-S7): the spike results cited here.
- ADR 0007, `0007-laroux-r1-platform.md`.
- ADR 0008, `0008-laroux-r1-rsc-runtime-and-server-functions.md`.
