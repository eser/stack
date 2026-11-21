---
id: TASK-288
title: 'Spike L-S7: skew, key rotation and codec robustness'
status: Done
assignee: []
created_date: '2026-10-24 01:30'
updated_date: '2026-11-21 04:02'
labels:
  - laroux
  - spike
  - track-l
milestone: m-7
dependencies:
  - TASK-189
priority: high
ordinal: 288000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
doc-3 section 22, spikes S13, SA9 and S-I12.
- S13 and SA9: build N, open a page, build N+1 with a changed component, a moved action and a changed flags byte, deployed with `--keep-assets 1`. From the open page run an unchanged action, a bound-argument action, the moved action, a navigation that loads a new lazy chunk, and a fetch-mode island. Repeat with a key rotation (new key second, then first, then the old kid retired) and with prerendered and dynamic seals. Check the one-shot reload guard against a CDN-cached old shell.
- S-I12: property-based tests of the island props codec against hostile input, timing-safe MAC comparison on WebCrypto, rotation, and the build-kid startup check.

Run everything in the scratchpad on the pinned Node 26 minor; nothing lands in the repo. Record the results in this task's notes and update doc-3 where they change the design. Gates: TASK-293, TASK-298.

Plan key: L-S7. Effort: medium.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 S13 records which calls succeed, which reload once and which fail, for each case
- [x] #2 The rotation order in doc-3 section 6.2 is confirmed or corrected
- [x] #3 S-I12 freezes codec v1 or lists the changes it needs
- [x] #4 doc-3 is updated where a result changes the design, and every gated task names the result it depends on
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Setup: the L-S6 prototype (rolldown 1.2.14, react, react-dom and react-server-dom-webpack 19.3.1, @vitejs/plugin-rsc 0.5.39) extended with a build id in every graph, `x-laroux-build: <buildId>~<keyring fingerprint>` on every response, 409 skew answers, keyring seals with kid and exp, a shared client skew guard, `--keep-assets` copies, prerendered pages served by the Node host and the build-kid startup check. Two generations of a fixture: N+1 changes a client component's props and markup, moves an action to another module, flips an action's flags byte to parallel, adds a route with a new client component and moves an island component. Browsers: Playwright 1.65.1 with Chromium 159 and WebKit 27.2; Firefox does not start on this macOS, so no Firefox check ran. Every suite ran on Node 26.12.0, and the Chromium S13 runs, rotation, guard, codec, token and timing suites also on the pinned 26.13.1, with the same results. S13 and rotation ran on the Node host only, not on workerd. Test keys were generated in the scratchpad. Nothing landed in the repo.
#1 S13, an open page of N against N+1, Chromium and WebKit alike, with and without `--keep-assets 1`: succeed with no reload: a data-only action, the sealed bound-argument action (N's seal unsealed on N+1), a prerendered page's sealed action (exp 0), signed and sealed fetch-mode islands (N+1 output in N's page), and no-JS posts of the bound action. Reload once: the unchanged action with refresh() (data delivered, N+1 tree dropped), the moved action and the flags-byte action (409 unknown id), the prerendered page's moved action, and a held interaction island whose chunk was gone without kept assets (chunk 404). Become a document load: navigations to a route with a changed client component and to a route only N+1 has. Fail: the moved island with a 404 (fallback for good; with ISLAND_UNKNOWN=409 it reloaded once) and the no-JS post of the moved action (409 page with a link). With kept assets the held island hydrated on N's code and replayed the click.
#1 Unguarded client (the policy off): N+1's tree rendered with N's client code with no error (`widget v1` under gen-2 server content); the changed-component navigation rendered N's component with N+1 props with kept assets and a blank page without them (chunk 404); the N+1-only route threw "unknown client reference"; 409s surfaced as ACTION_UNAVAILABLE; the held island stayed dehydrated after a 404.
#1 Guard: keeping only the last server value looped when a balancer sent each page's island request to the other of two builds: 695 document loads in 8 s in Chromium (684 on 26.13.1), 280 in WebKit; keeping every value (the last 8) both stopped after two reloads with the island error. With the keyring fingerprint in the value, a page that had already reloaded for build r2 reloaded once more after a kid was retired without a rebuild and then ran the action; with the value unchanged it surfaced ACTION_UNAVAILABLE, so a build-only key would strand those pages.
#1 CDN-cached old shell (N's prerendered page cached for 60 s, origin on N+1): the moved action reloaded once and then answered ACTION_UNAVAILABLE on two more clicks, in both browsers. The old shell hydrated with kept assets or with its assets cached at the CDN; with neither, its entry answered 404, it never hydrated, and no script could reload it.
#2 Rotation, two instances behind a round-robin balancer, 40 page/action pairs per step in both directions: P0, add k2 second (mid-rollout and done), promote and rebuild (mid: new build on [k2,k1] next to the old build on [k1,k2]), retire k1 (mid and done): 40 of 40 passed each. Promoting without the add-second step: the 20 posts that reached the instance on [k1] got 409 unknown-kid.
#2 A rebuild while the new key is second changes nothing: a build under [k1,k2] wrote laroux-build-keys.json with k1 only; under [k2,k1] with k2. So the documented order is corrected to: add second and deploy, promote and rebuild, retire once no deployed build lists the old kid, no CDN serves an older shell, and its dynamic seals expired or may cost one reload. The old kid's prerendered seal unsealed while the kid was second and got 409 after retirement.
#2 Startup check: exit 78 with `the keyring lacks kid k1, which this build's prerendered output was sealed with` for the old build on [k2], the k1-sealed build on [k2] and the new build on [k1]; the new build on [k2] and on [k1,k2] started. A dynamic seal under a 1.5 s TTL answered 200 at once and 409 expired after 2 s.
#3 Codec, fast-check 4.10.3, 20,000 runs per property: the prototype c1 failed round trips for -0 (encoded as "0"), typed arrays other than Uint8Array (decoded as objects), array holes (null) and invalid Dates (RangeError on encode); on hostile input it threw TypeError, SyntaxError and DOMException besides CodecError (3,977 of 20,000 JSON values, 19,729 of 20,000 texts) and accepted an invalid Date, NaN from any `n` text and tags with extra fields; the 64 KiB limit counted UTF-16 units (80 KB of UTF-8 passed) and only object keys counted against the budget (a 30,001-element array and a 12,000-element set passed).
#3 Result: codec c1 is frozen with those changes (doc-3 section 9): exact tags, `-0`, `u` for holes, `ta` for typed arrays, payload checks, CodecError only, a 10,000-node budget over elements, keys and entries, a UTF-8 byte limit, encode refusing invalid Dates and class instances. The frozen codec passed every property with no failure, 200,000 runs each on 26.13.1, worst decode 3.5 ms; refusing an invalid Date at encode is intended. Encoding follows key order, so equal entries in another order give another token.
#3 Tokens and seals, 3,000 runs each: across random keyrings a token or seal verified exactly when its kid was in the verifying ring and got 409 otherwise; a relabelled kid got 400; a seal for another id or with an edited exp got 400, a plaintext argument 400. One-character changes: 2 of 3,000 tokens still verified (the MAC's last base64url character carries unused bits, four spellings per MAC) and 14 threw a plain error from the tags field before verification; with canonical base64url decoding and tags read after verification, every change failed with TokenError or UnsealError.
#3 Keyring: the prototype accepted `a.b`, ` k1 `, an empty kid, a key with no kid and a kid named twice, and tokens minted with those kids failed their own format check; bad base64 threw a DOMException. The hardened parser refuses each with an error naming the entry or kid, never the key.
#3 Timing: crypto.subtle.verify of the right MAC and of MACs wrong at byte 0 and 31, 400 interleaved batches of 500: Node 26.12.0 7.2 µs per call, first against last -30.1 ± 86.9 ns (two standard errors), 26.13.1 7.8 µs, -34.4 ± 107.8 ns; workerd 1.20260730.1 under Miniflare 4.20260730.0, timed from outside since timers do not advance inside a request, 1,765 ns per call, 6.9 ± 11.9 ns. The early-exit positive control was not separable on Node (74 ± 100 and -25 ± 106 ns), so the measurement only bounds a leak above about 100 ns; MACs stay on WebCrypto verify and decrypt, never a JavaScript compare.
#4 doc-3: 3.2 and 20 (kept assets copied into dist/client/assets with `_prev/index.json`), 4.4 (409 for unknown actions, islands, kids and expired seals, the no-JS 409 page, `x-laroux-build` with the keyring fingerprint, a guard that keeps every value, navigation as a document load, the S13, guard and CDN results), 6.2 (kid and key rules, the corrected rotation order and its results), 6.3 (the seal format, exp after decryption, canonical base64url, the timing results) and 9 (frozen c1 and what changed, key order, tags after verification). TASK-293 and TASK-298, the gated tasks, and TASK-296, which owns the client guard, each name the result they depend on.
Open: an island response of another build that names client references would render them with the old build's code (the L-S7 islands named none), so TASK-298 should treat it like an action tree; DeferBoundary had no catch for a network failure, and WebKit logged an unhandled `Load failed` when the host restarted under an island request.
<!-- SECTION:NOTES:END -->
