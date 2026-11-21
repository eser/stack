# laroux R1 RSC runtime and server functions on React's Flight

## Status

Proposed on 2026-11-21, after the spikes L-S1 to L-S7 (TASK-282 to TASK-288).
The owner reads it before it is Accepted. The guard table it records is
provisional: TASK-283 recorded Chromium 159 and WebKit 27.2, and Firefox is not
recorded yet because Playwright's Firefox 159 build does not start on macOS 27
(TASK-283 stays In Progress for that check only). The table is final once
Firefox is recorded and matches.

It supersedes [ADR 0003](./0003-ssr-react-key-handling-strategy.md): R1 renders
HTML from the Flight stream with React's own client, so laroux no longer walks
and rebuilds the server tree before Fizz, and the key warnings that ADR handled
do not arise.

ADR 0007 records the packages, the build and the targets; ADR 0009 records
islands, server islands and prerendering. backlog doc-3 holds the full design.

## Context and Problem Statement

R1 gives laroux React server functions with React's own contract: module-level
and inline "use server", form actions, useActionState with a permalink,
useFormStatus, useOptimistic, temporary references and no-JS posts through
decodeAction and decodeFormState (decision-54). React supplies the wire format
(`react-server-dom-webpack`) and plugin-rsc supplies the directive transforms
(ADR 0007). Everything around them is laroux's: how an id reaches a function,
what an id reveals, how bound values are protected, what a response carries,
which requests are allowed, which route owns an action, how much a request may
cost, and what an open page does when the server was deployed again.

Every action id in a client artifact is a public endpoint (the CVE-2026-64643
class), and rsdw's reply decoder calls `fn.bind` with client-supplied bound
arguments. The questions are how to keep that surface no larger than React's
contract needs, on Node and on workerd, without a second wire format.

## Decision Drivers

- React's contract unchanged: a plain "use server" function works as React
  documents it, and laroux's helpers return ordinary server functions.
- No path from a forged request to user code with forged values: ids, bound
  arguments and prevState are checked before a handler runs.
- One rule set on both targets, built on WebCrypto only.
- A request's cost is bounded before its body is read.
- An open page survives a deploy with at most one reload.

## Considered Options

1. **Resolving ids.** rsdw's default `__webpack_require__` over a module map;
   or a laroux require shim over a strict reference table. The default resolves
   other exports of a module (L-S1), so laroux supplies the shim.
2. **Protecting bound arguments.** Override `.bind` so it seals; or seal only at
   compiled inline use sites and in `bindSealed`, and unseal inside the handler
   wrapper. rsdw 19.3.1's reply decoder calls `fn.bind` itself with the bound
   arguments the client sent, so a sealing `.bind` would seal forged values;
   laroux seals at use sites and never overrides `.bind`.
3. **Keys.** A key inlined into the build (as Next does); a per-isolate random
   key; or a runtime keyring with rotation. A build key strands pages across a
   key change, and a per-isolate key breaks seals across Workers isolates, so
   laroux reads a keyring at run time.
4. **Route binding.** Root-bound actions everywhere; or binding computed from
   the module graph, with root-bound as the fallback if it proved imprecise.
5. **Decoding cost.** A decode worker pool on Node; or a body cap before any
   read plus rsdw's own limits in process.

## Decision Outcome

### Resolution through a require shim

The bundler's define and inject map `__webpack_require__` and
`__webpack_chunk_load__` to laroux's per-environment shims in all three graphs.
The serverManifest is a Proxy over the frozen, null-prototype reference table
that throws for any key that is not a well-formed own id. L-S1 (SA3) showed why
a table alone is not enough: rsdw retries a missing `id#name` as `id` with
export `name`, so with a whole-module require `<id>#<other export>` reached
another export and `<id>#` or `<id>#*` decoded to the module object. The Proxy
rejected `''`, `#`, `*`, `x#y`, `<id>#`, `<id>#*`, `<id>#other`,
`<id>#__proto__`, `__proto__`, `constructor`, `toString` and `hasOwnProperty`,
in decodeAction and in a `$h` reply. The require answers a memoized promise of a
null-prototype module holding only the registered export, since rsdw reads that
promise's status on a second call. Handler wrapping lives in the require,
because plugin-rsc's server transform registers by side effect and ignores what
the registration returns (L-S2).

### Ids

`id = base64url(flags || SHA-256("laroux/<kind>/v1\0" + salt + "\0" +
rootRelativePath + "\0" + exportName)[0..15])`, 22 characters, for actions and
islands alike (doc-3 section 6.1). The salt is not a secret; a team that wants
ids hidden from someone with the source sets a private one. Authorization
belongs inside the handler. The flags byte carries the client-visible options
(kind, parallel, sealed bound, state, prevState-opaque, JSON accept), so changing
one changes the id. A module in `node_modules` hashes as
`<package>/<path inside the package>`, never the store path (L-S1). Anonymous
inline actions use an ordinal that counts every hoisted inline function; in
L-S5 inserting one shifted the ordinals and a stale page ran another function
with no error, so the dev server sends the page's render generation with every
post and answers 409 when the anonymous function moved.

### Keyring and sealing

- `LAROUX_KEYS="kid1:base64key,kid2:base64key"`, first key active, read at run
  time from `process.env` or the Worker env and never inlined. HKDF-SHA256
  subkeys per kid for `bound`, `flash`, `island-sign`, `island-seal` and
  `session`. A kid is 1 to 32 characters of `A-Za-z0-9_-`, named once; a key is
  canonical base64 of at least 32 bytes; parse errors name the entry, never the
  key (L-S7 found the prototype parser accepted kids that broke the token
  format).
- Seals are AES-256-GCM, `<kid>.<exp>.<base64url(iv + ciphertext)>`, with
  purpose, action id, kid and exp as additional data. They come only from
  compiled inline use sites and `bindSealed`, and the handler wrapper unseals.
  Forged plaintext bound arguments failed with 400 before user code on the RPC,
  `$h`-in-arguments and `$ACTION_REF_` paths (L-S1, SA3).
- base64url fields decode canonically only: without that, four spellings of each
  MAC verified (L-S7). MACs go through `crypto.subtle.verify` and tags through
  `decrypt`, never a JavaScript compare; L-S7 measured no timing difference
  above about 100 ns on Node and workerd.
- The build writes the kids it used to `laroux-build-keys.json`, and startup
  refuses a keyring that lacks one (exit 78 in L-S7). Production with sealing,
  fetch-mode Defers or the cookie session driver fails at startup without a
  keyring; there is no random-key fallback.
- Rotation order, corrected by L-S7: add the new key second on every instance
  and deploy; promote it to first and rebuild; retire the old kid once no
  deployed build lists it, no CDN serves an older shell and its dynamic seals
  have expired. With two instances behind a round-robin balancer every step
  passed 40 of 40; skipping the first step failed 20 of 40 posts with 409.

### State mode and prevState

On the no-JS path Fizz writes the initial state, or the last formState, as
plaintext `$ACTION_<n>:<k>` fields, and in L-S2 a forged value reached the
handler. A state-mode action that does not declare `usesPrevState` therefore
gets an opaque marker as prevState on both paths: the client stub sends a
null-prototype object, which encodeReply sends as a temporary reference. laroux
removes `$ACTION_` keys from FormData arguments on the JS path too, where React
posts the hidden fields (L-S2, SA2).

### The v1 envelope

Action responses carry `{ v: 1, ok, data | error, tree?, redirect?,
invalidate? }` inside the Flight body (doc-3 section 4.2). The client sets
`tree` inside the action's transition, so state and tree commit together: L-S2
saw no torn commit, three queued useActionState calls committed once and
useOptimistic reverted on `ok: false` (SA1). Serial actions are queued; a
`parallel` action never returns a tree, and a refresh inside one becomes
`invalidate`. `redirect()` in a JS call renders the target in the same response,
after its proxy.ts, and is a 303 on a no-JS post (SA11).

### The guard

`guardActionRequest` in `/guard` runs inside each endpoint's dispatch, so no
composition order skips it. JS calls, query POSTs, JSON and island POSTs reject
`Sec-Fetch-Mode: navigate`, accept `same-origin` and `none`, compare Origin
exactly, and need `x-rsc-action` with a text/plain or multipart body. No-JS page
posts need multipart, same-origin and `navigate` with destination `document` or
a frame. Query and island GETs reject navigations. An unsafe request with
neither Origin nor Fetch Metadata gets 403 unless its action sets
`headerless: "allow"` (decision-60). In L-S2, Chromium 159 and WebKit 27.2 sent
the values the table expects for every case, WebKit without `Sec-Fetch-User`,
which the guard does not read; a cross-site fetch carrying `x-rsc-action` failed
its preflight and never reached the server. The table is provisional until
Firefox is recorded (doc-3 section 5).

### Route binding

The build records which route segments' module graphs reach each action and
Defer target, and a POST outside an action's binding gets 404, so the proxy.ts
chain of the request path always owns the action. Binding is computed from each
segment's rsc scan graph plus the client graphs of the client references it
reaches. L-S1 (SA13) found it exact for shared chunks, client-imported actions
and literal dynamic imports, matching rolldown's chunk closures on 1.2.14 and
1.3.1, so no action falls back to root-bound. The walk stops at laroux's virtual
modules: the reference table imports every action module, and without the stop
L-S2 bound every action to every segment.

### Bodies and limits

The body cap comes from the action id before any read, enforced while
streaming; then `Request.formData()` or `text()` and decodeReply, the same on
both targets. In L-S2 a 100 MiB body stopped at the cap after 2 to 3 MiB with
server memory flat, and an unknown id got 404 with the body unread.
`replyArraySize` stays at rsdw's 1e6: rsdw counts the characters of strings
inside arrays, so 1e5 rejected a two-argument call with a 200,000-character
string. The worst payload of a 1 MiB corpus cost about 10 ms of CPU, 9 to 12 ms
per request on Node and up to 13 ms of wall time on workerd, so Node gets no
decode worker pool (SA10).

### Host port and request store

One AsyncLocalStorage per environment bundle, registered under a global symbol,
holds the request APIs. A second registration throws when its module loads; in
L-S4 that was the first request to the route that reached the copy, not startup,
and without the check the page answered 200 with an empty segment, so the build
also fails on two copies of the runtime in a server graph (SA5).

### Version skew

Ids are stable across builds unless an action moves or its flags change. Skew
answers are 409: an unknown action or island id, an unknown codec or kid, and an
expired seal; a no-JS post gets a 409 page linking to a fresh copy.
`x-laroux-build` is `<buildId>~<keyring fingerprint>`, and the client guard
reloads at most once per value it has seen, keeping every value. L-S7 showed
that a guard keeping only the last value looped between two builds behind a
non-sticky balancer (695 document loads in 8 s); keeping every value, it stopped
after two reloads. A 200 of another build delivers its data, drops its tree and
reloads; a navigation to another build becomes a document load; data-only
actions and sealed bound arguments of the old build ran on the new one with no
reload. `--keep-assets` must cover the longest HTML cache lifetime: an old shell
cached at a CDN without its assets never hydrated (L-S7).

## Consequences

- An app writes plain "use server" code; the helpers are optional and change
  nothing on the wire.
- Every id in a client artifact is public. The docs say authorization belongs
  in the handler, and a private salt only hides ids from readers of the source.
- Bound values captured by inline actions are confidential and tamper-evident;
  values a page posts as plain arguments are not, which is React's contract.
- Deploys need a keyring once anything is sealed or signed, and key rotation
  follows the three-step order with a rebuild in the middle.
- A deploy costs an open page at most one reload per build value; a moved action
  costs a no-JS user the form data.
- The guard rejects scripts and server-to-server callers that send neither
  Origin nor Fetch Metadata until they add an Origin or the action opts in.
- Firefox may still change the guard table.
- The require shim, the strict manifest and the prevState marker depend on rsdw
  19.3.1 internals; the React contract suite runs on every react or rsdw bump
  (decision-59).

## Links

- backlog doc-3: sections 3 to 7.
- decision-48, decision-54, decision-59, decision-60.
- TASK-282 (L-S1), TASK-283 (L-S2), TASK-285 (L-S4), TASK-286 (L-S5) and
  TASK-288 (L-S7): the spike results cited here.
- ADR 0003, `0003-ssr-react-key-handling-strategy.md`: superseded by this ADR.
- ADR 0007, `0007-laroux-r1-platform.md`.
- ADR 0009, `0009-laroux-r1-islands-server-islands-and-prerendering.md`.
