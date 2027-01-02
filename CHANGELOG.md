# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

## 6.1.1 - 2027-01-02

### Fixed

- **laroux**: serve static folders and switch to live apps without OpenTelemetry (9f50f92)
- **cli**: update managed installations and avoid GitHub API rate limits (e617c2c)

### Changed

- **nix**: update binary hashes for v6.1.0 (6d4d43e)

## 6.1.0 - 2027-01-02

### Added

- **docs**: add public API discovery, runnable examples and documentation checks (094b9c7)
- **ajan**: add planning, resumable transfers and HTTP policies to Eser and Ajan (7cf15a0)
- **ajan**: add scheduling, strict JSON and resilience APIs and refresh dependencies (c958a19)
- **ajan**: consolidate Go operations and preserve JavaScript extension points (311c3fd)
- **workflowfx**: add execution groups and parallelize CI and release checks (f84fb49)

### Fixed

- **ci**: preserve the selected Go patch when bootstrapping validation caches (614cc5a)
- **ci**: seed release objects with the resolved Go toolchain (a5212bb)
- **ci**: preserve timings when packages switch Go test groups (135a552)
- **ci**: keep cold Go timings across full reruns and update the noskills estimate (f1b1bc2)
- **noskills**: capture SSE events at connect and batch compatible TypeScript tests in CI (03b08c5)

### Changed

- **ci**: overlap macOS and TypeScript setup, reuse preflight builds and stream DLL checks (25cbfa4)
- **ci**: reuse build caches across upgrades and synchronize Mux startup checks (8b546b6)
- **postsfx**: isolate HTTP transports for parallel Twitter tests (1f875f3)
- **ci**: reduce macOS and Windows setup work and rebalance Go validation (0ba6c7e)
- **ci**: overlap laroux downloads and conventions checks and seed Mux builds (bd1fdb3)
- **ci**: deduplicate Go vet and overlap TypeScript and macOS checks (38c419c)
- **ci**: streamline Windows cache I/O and reuse macOS consumer downloads (a4a0dc7)
- **ci**: batch library builds for the macOS laroux smoke test (69ba2cb)
- **ci**: reuse preflight objects and overlap Windows installer compilation (53617b5)
- **ci**: reuse workflow builds and group Go release fixtures (0fab6ef)
- **ci**: balance cold Go builds and reuse macOS consumer outputs (eab3776)
- **ci**: share macOS and Node setup and rebalance Go race tests (c06c995)
- **ci**: overlap mux suites and prepare TypeScript builds during Node setup (ae56941)
- **ci**: report pipeline timings asynchronously and parallelize conventions (ebaa36c)
- **ci**: share Go build caches and overlap conventions and mux checks (e78e122)
- **ci**: balance Go dependencies, overlap Windows builds and prepare timings earlier (e13762f)
- **ci**: balance Go builds by median cost and streamline laroux and Windows smoke tests (7a03835)
- **ci**: overlap Windows smoke checks and balance Go race tests across existing jobs (a530f10)
- **ci**: share noskills builds with mux tests and start conventions on Ubuntu ARM (5d7d906)
- **ci**: isolate the conventions cache and reuse CLI builds in Go test helpers (d8cbae1)
- **ci**: balance Go test shards with separate cold and warm timings (8a6a432)
- **ci**: start Go lint sooner and overlap test builds with Node setup (55f939d)
- **ci**: parallelize smoke tests and separate Go shard caches (9a693a1)
- **ci**: balance Go tests, stabilize the legacy forwarder fixture and speed up reporting (478458c)
- **ci**: run golden tests with conventions and start TypeScript on Ubuntu ARM (2681bab)
- **ci**: balance Go test slots, consolidate TypeScript checks and start validation earlier (a22162a)
- **ci**: parallelize release preflight and remove redundant setup and smoke checks (60117be)
- **ci**: balance Go tests by package timings and split TypeScript validation (a68a3bf)
- **nix**: update binary hashes for v6.0.1 (6df5473)

## 6.0.1 - 2026-12-31

### Added

- **cli**: open eser.dev in the default browser with eser web (d40e045)
- **cli**: list known plugins and group shortcuts in eser help (e06fa1f)

### Fixed

- **clifx**: reject unexpected arguments before running CLI commands (f43f55c)
- **ci**: pass an explicit local tarball path to npm publish (671af64)
- **ci**: recover draft assets in the release notes job (7729b6a)

### Changed

- **backlog**: close TASK-422 with verified eser 6 release results (46e3ada)
- **nix**: update binary hashes for v6.0.0 (7390cec)

## 6.0.0 - 2026-12-30

### Added

- **laroux**: add the request guard tables per endpoint kind (19c748d)
- **laroux**: add the RSC runtime core with dispatch, envelope, keyring sealing and request store (5195866)
- **laroux**: add the RSC transforms for directives, ids, inline sealing, island aliases and Defer (4bcbb5d)
- **bundler**: add the environment host with app builds, manifests and alias entries (412c485)
- **httpfx**: report the address the HTTP/3 service bound (6ffe955)
- **standards**: let serve set how long a closing WebSocket waits (668956e)

### Fixed

- **eser**: embed the native asset verification key in package.json (930775a)
- **go**: update both modules to Go 1.27.5 and x/net v0.65.0 (349b834)
- type the mux frames the Go server sends in noskills-client (e5e3f03)

### Changed

- **eser**: show how to migrate imports and commands to eser 6 (b857727)
- **architecture**: accept the single eser package and shared skills catalog (7c0b3eb)
- **backlog**: close the laroux RSC runtime core task and source Flight from plugin-rsc (50b0a9a)
- **backlog**: close the laroux RSC transforms task (4cb590b)
- **bundler**: mark the environment host as experimental until laroux R1 (a8712d8)
- **backlog**: close the bundler environment host task (91228cc)
- **backlog**: renumber the laroux ADRs and amend the package layout decision (bf52c89)
- **adr**: propose the laroux R1 platform, RSC runtime and islands records (66a845f)
- **backlog**: record the laroux S7 spike results and their design changes (a179ca7)
- **backlog**: record the laroux S6 spike results and their design changes (e1df5ac)
- **backlog**: record the laroux S5 spike results and their design changes (31b9617)
- **backlog**: record the laroux S4 spike results and their design changes (d199bf3)
- **backlog**: record the laroux S3 spike results and their design changes (413875a)
- **backlog**: record the laroux S2 spike results and their design changes (630f368)
- **backlog**: record the laroux S1 spike results and their design changes (1d7e6cb)
- **backlog**: close the noskills-client mux types task (236d2b3)
- **backlog**: close the native function review findings task (baaf9a3)
- **backlog**: close the HTTP/3 port and TypeScript noskills tasks and plan the client mux types (68a1c2c)
- **backlog**: close the synchronization point task and plan the HTTP/3 test port fix (e12d2ca)
- order the tests that waited or timed by a synchronization point (cdf0977)
- **backlog**: record the deno-free gate run of the cutover task (11513d9)
- **backlog**: close the eser and noskills channel tasks (5785962)
- **noskills**: keep the Homebrew dry run from autoremoving formulae (b749113)
- **workflowfx**: evaluate step expressions without expr-lang (e11cb5a)
- **nix**: update binary hashes for v5.1.0 (eb784e7)

### Removed

- **eser**: publish one package with public modules and a shared skills catalog (aa09318)
- **functionsfx**: close the open review findings of the native function work (a9847b2)
- **noskills**: run watch, web and manager in Go and drop the TypeScript packages (4f0ebe9)

### Migration

- Install `eser` and switch library imports to its public paths. For example,
  change `@eserstack/streams` to `eser/core/streams`. Use `npx eser laroux`,
  `npx eser noskills` and `npx eser posts` for the CLI tools. See the
  [migration guide](docs/agents/eser-migration.md) for the import converter
  and optional peer dependencies. The old packages remain available at
  their previous versions.
- Workflow step expressions (`if`, `loop.over` and `${{ }}`) run on a smaller
  evaluator instead of the Expr library, which kept about 2.5 MB of unused
  methods in the native library. It takes literals, member and index access,
  `len`, arithmetic, comparisons, `in`, `contains`, `startsWith`, `endsWith`,
  the logic operators, `??` and `?:` (the table in the `@eserstack/workflows`
  README). Expr's other built-in functions, closures, method calls, ranges,
  slicing, `matches` and string indexing now fail with an error; compute such
  a value in an earlier step and read it from `steps` or `variables`.
- The npm packages `@eserstack/noskills`, `@eserstack/noskills-web` and
  `@eserstack/mux` get no new versions: every noskills command, `watch`, `web`
  and `manager` included, runs in the Go binary that the npm package `noskills`
  launches, which no longer depends on them. Run `noskills web`,
  `noskills watch` and `noskills manager` instead of their TypeScript CLI, and
  drop imports of these packages; `@eserstack/noskills-client` now carries the
  mux frame types it used from `@eserstack/mux`. `NOSKILLS_TS_CLI`,
  `NOSKILLS_TS_BUNDLE` and `NOSKILLS_NO_FORWARD` have no effect, and a word
  that is not a noskills command fails instead of reaching a TypeScript CLI.
- `@eserstack/workflows`: `createNativeFunctionTool(caller)` is
  `createNativeFunctionTool(caller, functions)`, where `functions` are the
  descriptors of the bridge's `functionList` (`listFunctions` in
  `@eserstack/ajan/ffi/functions`). A `native-function` step reads the output
  as a `ToolOutput` only when the function declares the `workflow` trigger,
  as the Go engine does; before, `{ passed: false }` from any function failed
  the step.

## 5.1.0 - 2026-11-17

### Added

- **scripts**: bootstrap the npm names a release publishes first (16051b4)
- **eser**: port the commands only the TypeScript eser had (801987e)
- **eser**: publish the npm eser as a launcher of the Go binary (bc89c6d)
- **kit**: install recipe dependencies from npm only, never from JSR (a982817)

### Fixed

- **release**: fit release notes over the GitHub limit by linking the sections that do not fit to the changelog (c090206)

### Changed

- **release**: record the eser platform package bootstrap (eaf6fc9)
- **noskills**: keep only watch, web and manager in the TypeScript noskills (2caa1c0)
- **noskills**: run the golden harness and the noskills tests on Go only (f1bce33)
- **backlog**: close the TypeScript eser deletion task (dc2d7b2)
- **eser**: delete the TypeScript CLIs of ai, cs, kit and workflows (85aa923)
- **codebase**: delete the TypeScript twins of the eser codebase commands (3776a21)
- **eser**: delete the TypeScript eser and run pnpm cli on the Go eser (7240723)
- **noskills**: publish the npm noskills launcher from a workspace package on the library emit (1c49137)
- **backlog**: close the Go gate runner task and record the eser porting decisions (c32a2a0)
- **scripts**: name eser codebase dist in the release script comments (825b2ce)
- **laroux-bundler**: take over directive-analysis from codebase (e231ab9)
- **shell**: take over cli-support and the system commands from codebase (4ddb4e5)
- **eser**: move the release build commands from eser dev to eser codebase dist (a7eb042)
- **backlog**: plan moving the codebase helpers to shell and laroux-bundler (ff774e3)
- **nix**: update binary hashes for v5.0.0 (aaa2877)
- **go**: move both modules to Go 1.27, whose encoding/json runs on v2 (1357bd6)
- replace the stale @std examples with npm packages and node built-ins (43f6b86)

### Migration

- The npm package `eser` runs the Go eser, and `@eserstack/cli` is no longer
  published. Install the CLI with `npm install -g eser`; its commands, flags
  and manifest scripts are the same.

  ```bash
  # Before
  npx @eserstack/cli codebase validate-eof
  # After
  npx eser codebase validate-eof
  ```

- The TypeScript commands and validators of `@eserstack/codebase` are removed;
  run them through the Go eser. The package keeps its library: git, package
  config and workspace discovery (`@eserstack/codebase` is now `./mod`, no
  longer the CLI). The removed exports are `./module`, `./validation`,
  `./install`, `./release`, `./versions`, `./changelog-gen`,
  `./release-notes`, `./release-tag`, `./gh`, `./gh-contributors`,
  `./commitmsg`, `./file-tool`, `./file-tools-shared`, `./walk-stream`,
  `./validate-stream`, `./npm-externals`, `./npm-workspace-specifiers` and
  every `./validate-*`.

  ```typescript
  // Before
  import * as validation from "@eserstack/codebase/validation";
  await validation.validate({ root: "." });
  ```

  ```bash
  # After
  npx eser workflows run -e precommit
  ```

- The TypeScript CLIs of `@eserstack/ai`, `@eserstack/cs`, `@eserstack/kit`
  and `@eserstack/workflows` are removed; `eser ai`, `eser cs`, `eser kit` and
  `eser workflows` run the same commands. Each package root is its library
  (`./recipes` for kit). The removed exports are `./module` of ai, kit and
  workflows, `./commands/ask` and `./commands/list` of ai, `./cli` of cs,
  `./mod` and `./recipes/handlers` (with its add, list, clone and update
  entries) of kit, and `./run` and `./list` of workflows.

  ```bash
  # Before
  node node_modules/@eserstack/workflows/main.ts run -e precommit
  # After
  npx eser workflows run -e precommit
  ```

- The TypeScript CLI of `@eserstack/noskills` holds `watch`, `web` and
  `manager` only, the commands the Go noskills still forwards; every other
  command and its modules, and the `./go-noskills` export, are removed. Run
  the `noskills` binary (`npm install -g noskills`). The git guard of
  `@eserstack/agents` (`agents.gitGuard` and the `./guards` export) is removed
  with it; the Go hook `noskills invoke-hook pre-tool-use` runs the guard.

  ```bash
  # Before
  node node_modules/@eserstack/noskills/main.ts spec new "add a login page"
  # After
  noskills spec new "add a login page"
  ```

## 5.0.0 - 2026-11-16

### Added

- **workflows**: add native-function and go-workflow tools and register them on workflows run (d87fa11)
- **codebase**: generate the TypeScript types of the native functions from their Go structs (0a4890b)
- **functions**: call native functions through fromNative and fromNativeStream (ad29c13)
- **ajan**: serve functionsfx through functionCall, functionList and functionStream (64544c0)
- **workflowfx**: run functionsfx functions as workflow tools, validators and streamed steps (ad5bbc3)
- **functionsfx**: add the Go function model with combinators, pipelines, streams and triggers (3fea650)
- **logging**: resolve category configs in logfx and configure without the bridge (1a50f5d)
- **httpclient**: decide retries and backoff in Go through the bridge (1dff0ff)
- **formats**: read CSV in formatfx through the bridge and keep the lossless codecs in TypeScript (8c14b5d)
- **collector**: generate manifests and specifier identifiers in collectorfx through the bridge (7a14046)
- **config**: read dotenv and config files in configfx through the bridge (1b41984)
- **crypto**: hash combined parts in cryptofx through the bridge (dc606e5)
- **cache**: resolve the XDG and app cache paths in Go through the sync bridge (bf07d11)
- **ajan**: load the library synchronously for callers that cannot await (e0b9831)
- **cache**: resolve the cache paths in cachefx and check existence through the bridge (773d806)
- **codebase**: enforce the laroux package boundaries with a shrinking importer allowlist (4ebf453)
- **standards**: add drain, timeouts, unix socket and opt-in trustProxy to runtime.http (78813a2)
- **laroux-server**: ship the npm package laroux as a bin and smoke-test dev, build and serve (fe12edf)
- **recipes**: list laroux as a dev dependency of laroux-app (43a6109)
- **eser**: forward eser posts to npx with the @eserstack/posts package (72ac360)
- **posts**: ship an eser-posts bin that runs the posts CLI from dist (12951dd)
- **npm**: build noskills, its client and web packages and cli to dist for npm (73cfe83)
- **npm**: build the laroux and bundler libraries to dist for npm (09dc23b)
- **npm**: build the service and tooling libraries to dist for npm (24de320)
- **npm**: build the infrastructure libraries to dist for npm (a09a64c)
- **npm**: build the core utility libraries to dist for npm (d39758a)
- **npm**: build primitives, standards and ajan to dist for npm (81c701e)
- add the tsc 7 library build, its manifest generator and the library consumer check (47b11f4)
- replace the @std parsers with vetted npm packages and extract tarballs in Go (b7b77fb)
- move the FFI bridge to a dispatcher ABI, drop the @std utilities and run the gate on the Go eser (e0513ab)
- bring the noskills Go binary, the archive forwarding stubs and deno compile detection into the cutover (1c4cc2d)
- port noskills to Go and render mux panes from server screens (c479f66)

### Fixed

- **codebase**: write changelog entries of the wildcard scope without a label (ab4f957)
- **nativefx**: start the next workflow step only after the reader takes the last one (3feb369)
- **ajan**: run a function stream only as far as its reader asks (e5024c9)
- **standards**: listen on both loopback addresses when runtime.http serves localhost (ba2cd28)
- **go**: build both modules with go1.26.11 to close the net/http advisory GO-2026-6859 (4fe2c72)
- **muxfx**: return a flooded caller after 64 events instead of a full queue (9fc169a)
- **security**: close the remaining CodeQL alerts before 5.0.0 (dc3c105)
- **noskillsserverfx**: confine workspaces registered by path to a workspace root (9086e16)
- **deps**: move to the latest versions and close the open Dependabot alerts (b4dec94)
- **ci**: keep the release, bridge and reactor tests independent of the runner (2ed29f1)
- **muxfx**: let a caller return while a pane floods the event queue (a6d2598)
- **codebase**: create a missing GitHub Release as a draft in syncReleaseNotes (79ea824)
- **logging**: deliver records to the configured sinks and filters (5ab6c08)
- **logging**: share one Go logger per category and level and close them when the logger cache clears (c47bd52)
- **formats**: read and write CSV with the delimiter deserialize and serialize are given (fb55efd)
- **parsing**: keep the function-based lexer in TypeScript and carry the bridge load error (f3fbd5f)
- **laroux-server**: keep the server host for a double-slash /rsc pathname (8e99440)
- **standards**: keep the request host for a double-slash target in runtime.http (d76f9f7)
- **recipes**: correct the library-pkg steps for a package outside the workspace (8921422)
- **codebase**: stop a release when its changelog step fails and keep insertIntoChangelog in step with Go (f7807c2)
- **eser**: show the Unreleased notes in the changelog-gen dry run (7cd126b)
- **codebasefx**: move the Unreleased notes into the released version section (d3ecfff)
- **laroux-server**: print help for laroux dev, build and serve instead of starting them (e55fef8)
- **recipes**: name a scaffolded laroux-app after the project (8eb0a3d)
- **laroux-server**: scaffold laroux init from the kit recipes and clean up after a failed init (9eac3af)
- **codebasefx**: render Homebrew formulas that pass brew audit and keep laroux deprecated (e2d8d2f)
- **noskills**: pack the platform binaries with their execute bits (ba43c33)
- **noskills**: make the platform binary executable before the launcher runs it (01c622d)
- **ajan**: keep node:worker_threads out of the published offload declarations (736c612)
- **go**: move to go1.26.10 and golang.org/x/net v0.60.0 to clear the govulncheck advisories (a50a768)
- **posts**: mark the eser-posts bin entry executable like the eser bin (41a336e)
- **kit**: apply a local registry's files from the working tree and print native dependency instructions (cac95c3)
- **ajan**: pass local to kitApplyRecipe and answer its dependency instructions (aead6b8)
- **eser**: apply the working tree's recipe files with kit add --local (b9e8b57)
- **kitfx**: resolve a local manifest's files against its directory and add npmDev dependencies (7aa2782)
- **codebasefx**: report optional-chained and aliased process access in validate-runtime-js-apis (da725fc)
- **codebase**: honour .gitignore on the WASM fallback by walking the host's git listing (97e74b3)
- **codebase**: clear the repository env git exports to hooks before the gate runs (1f9f99d)
- **workflows**: match --only against shell step names and fail when it selects no step (bb42931)
- quote skill descriptions and flag unquoted YAML values (d6408b6)
- apply audit fixes and restructure agent skills (1b55c88)

### Changed

- **backlog**: file the tests that wait or time instead of synchronizing (06b4f03)
- **ajan**: count reactor instances instead of timing warm calls (c69e206)
- **node**: pin Node 26.13.1, the latest LTS (6573569)
- **backlog**: file the open review findings of the native function work (487d4c1)
- **adr**: keep the function model in Go and call it from TypeScript (98ece9b)
- **backlog**: close TASK-384 and TASK-385 after a green main run (691a9c4)
- **release**: publish the GitHub Release only after its archives are attached (b542d47)
- **backlog**: file the formats delimiter and logging sink and handle bugs found in TASK-267 (6b94d1e)
- **backlog**: close TASK-267 and record the leaf library migration in the changelog (58138be)
- **eser**: compare cs generate with the TypeScript CLI only through the bridge (88b2424)
- **backlog**: record TASK-314 as done and defer the workerd-graph fixture to TASK-315 (dcc1f10)
- **backlog**: record TASK-292 as done with the L-S4 check still open (9d65bbe)
- **backlog**: add TASK-376 for releases shown as latest without archives (8a5a0e4)
- **readme**: install the packages from npm instead of the frozen JSR (4769367)
- **backlog**: record TASK-373 as done (b826478)
- **release**: document that a release moves the Unreleased notes (17c5e56)
- **scripts**: run the release notes script on a released changelog (d74034e)
- **backlog**: record TASK-241 as done with the owner checklist (779396e)
- **changelog**: cover every break since 4.5.2 in the 5.0.0 migration notes (5c368d5)
- **backlog**: record TASK-372 as done (d6895c3)
- **backlog**: record TASK-370 as done (96b49e7)
- **backlog**: record TASK-371 as done (3f07b32)
- **backlog**: record TASK-240 with the homebrew-tap patch and the template decision (d891ad7)
- **backlog**: add TASK-372 for the laroux help flags and a versioned scaffold (7fc6b76)
- **backlog**: record TASK-213 as done with the ACs the Go port left (6829b78)
- **backlog**: record TASK-210 as done (b3f97e5)
- **backlog**: record TASK-368 as done (0d0c9d8)
- **preflight**: pack the noskills packages with pnpm as the publish job does (25f5198)
- **backlog**: record TASK-369 as done (436911a)
- **backlog**: record TASK-364 as done (f1fb956)
- **backlog**: record TASK-362 as done (2d2443a)
- **ajan**: measure the warm reactor calls in up to three rounds so gate load does not fail them (b6d2a38)
- **backlog**: record TASK-365 as done (43bc22a)
- **codebase**: cover optional-chained process access in validate-runtime-js-apis (d7645eb)
- **ajan**: read the loader's environment in one place and record why it reads process (6dd8062)
- **backlog**: record the pnpm pack mode of the noskills platform binaries (e50399b)
- **release**: publish the libraries to npm from the publish job with a preflight dry run (6c1b071)
- **backlog**: record TASK-252 as done (7a9f8ed)
- **preflight**: run eser-posts, laroux and noskills from packed packages (1773444)
- **workflowfx**: bound the jsonschema init by its allocations, not its clock time (de334bc)
- **release**: build, pack and import the libraries in preflight and check their npm fields on commit (f83193f)
- delete what is left of Deno and Bun (08a20e8)
- finish the noskills, codebase and CI validation moves to Node (ec3d009)
- move codebase, cli, posts, shell, kit, ai and the gate workflows to Node (0684f85)
- move standards, ajan, laroux and the leaf packages to Node (dc6c0c8)
- move tests to node:test and benches to mitata (af3fd9b)
- rewrite deno lint pragmas for oxlint (e439cc8)
- ignore the oxfmt reformat in git blame (f91d1b1)
- format the repository with oxfmt (ca80fef)
- add the Node toolchain configuration and editor and agent settings (92b3693)
- completed some backlog tasks. (4d259b4)

### Removed

- **ajan**: run blocking bridge calls in worker threads and let the CLI exit with its exit code (09f979a)

### Migration

Breaking changes since 4.5.2, grouped by package, each with the change you make
to upgrade. The runtime and distribution changes come first, then the
TypeScript packages, the Go packages under `pkg/ajan/`, the native bridge, and
the recipes. Changes that only fix a bug and need nothing from you are not
listed.

#### Runtime, toolchain and distribution (ADR 0005)

5.0.0 is the first release after the move from Deno to Node and Go. Every item
here applies whichever package you use.

- The TypeScript packages need Node 26.9 or later. Deno and Bun are no longer
  supported, and no package tests or ships an adapter for them. Run your code
  with `node`:

  ```bash
  # Before
  deno run -A main.ts
  # After
  node main.ts
  ```

- The native bridge (`@eserstack/ajan`) loads the Go library through `node:ffi`,
  which Node turns on by default from 26.9. `koffi` is no longer a dependency.
  `--no-experimental-ffi` turns `node:ffi` off, and the bridge then falls back
  to the WASM build. Under the permission model, grant FFI access:

  ```bash
  # Before: deno run --allow-ffi main.ts
  # After
  node --permission --allow-ffi --allow-fs-read="*" main.ts
  ```

- JSR is frozen at 4.5.x (decision-5). The 4.5.x versions stay available but get
  no updates; from 5.0.0 every package is on npm under the same name. Switch
  each `jsr:` dependency to the npm package:

  ```bash
  # Before
  pnpm add jsr:@eserstack/fp
  # After
  pnpm add @eserstack/fp
  ```

  A CLI installed with `deno install jsr:@eserstack/cli` stays on 4.5.x.
  Remove it and install from npm or the install script:

  ```bash
  # Before
  deno install -g -A jsr:@eserstack/cli
  # After
  npm install -g eser
  # or
  curl -fsSL https://raw.githubusercontent.com/eser/stack/main/etc/scripts/install.sh | sh
  ```

- The release binaries are Go programs built by `eser dev compile`, not
  `deno compile` bundles: `eser` (`cmd/eser`), `noskills` (`cmd/noskills`) and
  `noskills-server`. Archive names keep the Rust triples, so
  `eser-v5.0.0-aarch64-apple-darwin.tar.gz` follows the 4.5.x pattern. An
  installed v4.5.x `eser` or `noskills` binary updates to the Go binary with
  `eser update` or `noskills update`, as before.
- The Go `eser` binary (install script, Homebrew, Nix, `eser update`) carries
  no posts, laroux or noskills code. `eser posts`, `eser laroux` and
  `eser noskills` run `eser-posts`, `laroux` or `noskills` from `PATH` or from
  a directory of `ESER_PLUGIN_PATH`, and otherwise
  `npx --yes laroux@<version>` (or `noskills@<version>`,
  `--package @eserstack/posts@<version> eser-posts`), which needs npx and the
  network. Without npx they print the `npm install -g` command and fail.
  Install the tools you use:

  ```bash
  npm install -g noskills laroux @eserstack/posts
  ```

  The binary also drops the `.`, `nos` and `wf` aliases, the `ajan` command
  and `eser codebase commitmsg`. Use `eser codebase` (or `eser cb`),
  `eser noskills` and `eser workflows`; the commit-msg hook that
  `eser codebase install` writes runs `eser workflows run -e commitmsg`. The
  npm `eser` package is still the TypeScript CLI in 5.0.0 and keeps them.

- The Go `noskills` binary runs the commands it does not implement in the
  TypeScript CLI: the one `NOSKILLS_TS_CLI` names, the one the npm launcher
  ships, or `npx --yes noskills@<version>`. A `noskills` installed from an
  archive therefore needs Node, npx and the network for those commands, or
  `NOSKILLS_TS_CLI` set to a local CLI such as
  `node /path/to/noskills/main.ts`.
- `noskills` ships as the Go binary through every channel. The `noskills` npm
  package is a launcher: it depends on the matching
  `@eserstack/noskills-<platform>` package (`darwin-arm64`, `darwin-x64`,
  `linux-arm64`, `linux-x64`, `win32-x64`), runs its binary, and carries the
  TypeScript CLI for the commands the binary forwards. `npx noskills` and
  existing `npx eser@latest noskills` hooks keep working.
- `laroux` is on npm only from 5.0.0 and ships no binary of its own. Install it
  from npm:

  ```bash
  # Before
  curl -fsSL https://raw.githubusercontent.com/eser/stack/main/etc/scripts/install.sh | sh -s laroux
  # After
  npm i -g laroux
  ```

  Every release still ships an archive under the `laroux` name, holding
  `cmd/legacy-forwarder`: an installed v4.5.x laroux binary updates to it, and
  it then runs `npx --yes laroux@<version>`, or prints `npm i -g laroux` when
  `npx` is missing. Run `npm i -g laroux` once and remove the old binary.

- The npm package `laroux` is no longer a single-file bundle. It holds the
  `laroux` bin only and depends on `@eserstack/laroux-server` at the same
  version, so react, react-dom, rolldown, sharp, lightningcss and tailwind
  install as dependencies instead of being inlined, and the CLI renders with
  the app's React and shares its action registry. In an app, import the
  `@eserstack` packages and list `laroux` as a dev dependency, so the bin runs
  the app's own copies:

  ```jsonc
  // Before
  "dependencies": { "@eserstack/laroux": "npm:@jsr/eser__laroux@^4.0.43" }
  // After
  "dependencies": { "@eserstack/laroux": "^5.0.0" },
  "devDependencies": { "laroux": "^5.0.0" }
  ```

- `etc/scripts/install.sh` and `install.ps1` decide from the release they
  install: the latest one, or the one `ESER_INSTALL_VERSION` (install.sh) or
  `-Version` and `$env:VERSION` (install.ps1) names. When that release has no
  archive of `eser`, `noskills` or `laroux` for your platform, the script prints
  `npm i -g <product>` and exits non-zero without installing; `laroux` gets that
  answer from 5.0.0 on. `noskills-server` has no npm package, so a missing
  archive is an error:

  ```bash
  # Pin a release; 5.0.0 and v5.0.0 both work
  curl -fsSL https://raw.githubusercontent.com/eser/stack/main/etc/scripts/install.sh | ESER_INSTALL_VERSION=5.0.0 sh -s noskills
  ```

- Homebrew (`eser/tap`) and the Nix flake install the same Go binaries.
  `nix/hashes.json` entries can carry their own `version`: a binary the release
  has no archives of keeps the entry of the release that had them, with that
  release's version in the entry, and the flake fetches each archive at its
  entry's version. A tool
  that reads the file takes an entry's `version` before the top-level one.
- The `laroux` formula of the Homebrew tap installs the laroux forwarding stub
  and is deprecated with `deprecate!`: `brew info` prints that laroux is now on
  npm, and Homebrew disables the formula on 2027-10-27. Add laroux to your app
  from npm instead:

  ```bash
  # Before
  brew install eser/tap/laroux
  # After
  npm install --save-dev laroux
  ```

- `NOSKILLS_WORKER_RUNTIME` is not read anywhere, so its `deno` and `bun` values
  no longer pick a runtime; noskills-server runs mux sessions itself (see
  Go: pkg/ajan/noskillsserverfx below). Remove the variable.
- `DENO_ENV` no longer names the environment in `@eserstack/config` or
  `eser cs` (see those sections). Set `ENV`, `APP_ENV` or `NODE_ENV`:

  ```bash
  # Before
  DENO_ENV=production node app.ts
  # After
  NODE_ENV=production node app.ts
  ```

- `@eserstack/jsx-runtime` and `@eserstack/laroux-runtime` are removed, with the
  `jsx-runtime-app` and `cool-lime-app` recipes; their published 4.5.x versions
  stay available. Use React's own JSX runtime (`"jsx": "react-jsx"` in
  `tsconfig.json`) and `@eserstack/laroux` for apps.

#### @eserstack/noskills

Run `noskills init` (or `eser noskills init`) once after upgrading. It rewrites
the hook files, the generated rule files and the copies of the built-in concerns
in `.eser/concerns/`, which several entries below depend on.

- `noskills invoke-hook pre-tool-use` refuses a call with exit code 2 and writes
  `noskills: <reason>` to stderr. It used to exit 0 with JSON only; the JSON is
  still on stdout for Claude Code, Codex and Copilot CLI. A script that calls
  the hook treats 2 as a denial:

  ```bash
  noskills invoke-hook pre-tool-use < tool_call.json
  # Before: any non-zero exit meant the hook crashed
  # After: 0 allows the call, 2 refuses it, anything else is a failure
  ```

- Kiro hooks moved from `.kiro/settings/hooks.json`, which Kiro does not read,
  to `.kiro/hooks/noskills.json` in Kiro's v1 format. `noskills init` writes the
  new file and removes noskills' `_noskills` entries from the old one, deleting
  it when nothing else is left. Kiro IDE 1.0 or CLI 3.0 is needed.
- `.codex/hooks.json` uses Codex's event-to-matcher-group format. Codex no
  longer gets a post-ask-user-question hook and now gets a post-bash hook. Run
  `noskills init`, which also converts your own entries, then open `/hooks` in
  Codex and trust the noskills hooks:

  ```jsonc
  // Before: a list of entries
  {
    "hooks": [
      { "event": "PreToolUse", "command": "noskills invoke-hook pre-tool-use" }
    ]
  }
  // After: events map to matcher groups
  {
    "hooks": {
      "PreToolUse": [{
        "matcher": "^(Bash|apply_patch)$",
        "hooks": [{
          "type": "command",
          "command": "noskills invoke-hook pre-tool-use",
          "timeout": 30
        }]
      }]
    }
  }
  ```

- `.github/hooks/noskills.json` uses Copilot CLI's camelCase event lists
  (`"preToolUse": [{ "type": "command", "matcher": "...", "command": "...", "timeoutSec": 30 }]`)
  instead of named objects such as `"noskills:preToolUse"` with a `command`
  array, which Copilot CLI rejected. `noskills init` drops the old keys.
- The OpenCode plugin `.opencode/plugins/noskills.ts` exports `NoskillsPlugin`
  instead of `export default`, runs the stop hook on `session.idle` instead of
  `session.deleted`, and refuses a guarded tool call when the PreToolUse check
  times out, fails or cannot start. Run `noskills init`. If the noskills command
  can be missing on a machine, install it there, or remove the plugin file
  (`noskills purge` now removes it).
- In agent mode, `noskills next` in DISCOVERY returns every unanswered base
  question in `questions`, and `currentQuestion` is gone from the output and
  from the `compiler.DiscoveryOutput` type. Send the answers as one JSON object
  keyed by question id; plain text still answers the first open question. Run
  `noskills init` (or sync) so the generated rule files state the new rule:

  ```bash
  # Before: one call per question, read from currentQuestion
  noskills spec checkout-flow next --answer="Orders are copied by hand"
  # After: one call with every answer
  noskills spec checkout-flow next --answer='{"status_quo":"Orders are copied by hand","ambition":"..."}'
  ```

- A JSON answer that holds only some base question ids records those answers; it
  used to be stored, as a whole string, as the answer to the current question. A
  JSON answer whose key is not a base question id, whose value is not a string,
  or that holds no answer is refused with `{error}` and exit code 1. Key each
  answer by `status_quo`, `ambition`, `reversibility`, `user_impact`,
  `verification` or `scope_boundary`.
- Pending follow-ups now keep the base answers from completing discovery. `next`
  hands them out one at a time, and settling the last one moves the spec to
  DISCOVERY_REFINEMENT. `followup <id> --answer` and `--skip` on an id that is
  not a pending follow-up fail with exit code 1 instead of reporting success.
  Register follow-ups before you submit the base answers, then run the command
  `next` gives for each one:

  ```bash
  noskills spec checkout-flow followup status_quo "Which teams copy orders?"
  noskills spec checkout-flow next --answer='{"status_quo":"...",...}'
  noskills spec checkout-flow followup followup_id --answer="Support and sales"
  ```

- The ask-token file (`.eser/.state/progresses/ask-token.json`) holds a `steps`
  list, each step named by question id, instead of top-level `stepId` and
  `match` fields. noskills still reads tokens in the old format; a tool that
  reads the file itself reads `steps[i].stepId` and `steps[i].match`.
- `ConcernDefinition.reminders` entries are `string | { text, scope? }`
  (`ConcernReminder`). Read them through the helpers, which accept both shapes;
  concern JSON with plain strings loads unchanged:

  ```typescript
  import * as noskills from "@eserstack/noskills/mod";

  // Before: const text = concern.reminders[0];
  const text = noskills.concerns.reminderText(concern.reminders[0]);
  const scope = noskills.concerns.reminderScope(concern.reminders[0]);
  ```

- noskills no longer guesses where a reminder applies from words in its text
  ("slop", "ui element", "api doc", "migration", "rollback" and others). A
  custom concern that relied on those words now puts those reminders in every
  spec's EXECUTING instruction, and nothing is file-specific without a `scope`.
  Add the scope (`ui`, `api`, `data` or `migration`) to those reminders, and run
  `noskills init` to rewrite the built-in concern copies in `.eser/concerns/`,
  or beautiful-product's UI reminders reach every spec:

  ```jsonc
  // Before
  "reminders": ["Every UI element has an empty state"]
  // After
  "reminders": [
    { "text": "Every UI element has an empty state", "scope": ["ui"] }
  ]
  ```

- Built-in concerns changed where their content applies. Three beautiful-product
  reminders (empty states, landing page rules, design rating rubric) and
  qa-tested's Health Score Rubric now need a `ui` spec, and compliance's three
  PII and data reminders a `data` spec. developer-experience DX Principle 1 and
  documented's migration-guide reminder need `involvesMigration`. peer-reviewed
  Suppressions, ship-ready CHANGELOG, deploy-ready Rollback plan and
  production-ready Runbook moved from the per-edit hook into the EXECUTING
  instruction. The sections compliance data-handling and retention-policy
  (`data`), documented api-documentation (`api`) and long-lived
  migration-deprecation (`migration`) stay hidden until the classification has
  the flag. A spec already in flight shows the change when its classification is
  next applied. Run `noskills init` to refresh the copies in `.eser/concerns/`.
- A scoped reminder delivered per file also needs the spec's flag: a `ui`
  reminder is no longer added for a `.tsx` edit in a spec without
  `involvesWebUI`, and an `api` reminder is now added for a source file while
  the spec has no classification yet. No change needed.
- A concern file with an unknown or malformed `scope`, such as `"UI"` or a value
  that is not a list, is refused: `persistence.listConcerns` skips it with a
  stderr warning naming the file and entry, `concerns.loadConcerns` throws, and
  `noskills pack install` of a remote pack stops. Before: `"scope": "UI"`.
  After: `"scope": ["ui"]`, with values from `ui`, `api`, `data` and
  `migration`.
- `SpecSectionDefinition.condition` is optional and `SpecSection` has a new
  `scope` field. A legacy `condition` that names no classification flag now also
  hides the section in `template.renderSpec`, as `living.ts` already did. No
  change needed for valid conditions.
- `noskills purge` moves what it removes into
  `.eser/.state/purge-history/<entry_id>/` and keeps the 5 newest entries,
  instead of deleting it. To remove the content from disk, pass `--no-history`,
  and delete `.eser/.state/purge-history/` to drop copies from earlier purges.
  Before: `noskills purge --force`. After:
  `noskills purge --force --no-history`.
- `noskills purge` refuses arguments it does not know, with exit code 1; it used
  to ignore them. Only `--force`, `--no-history`, the mode flags and the
  `restore` subcommand are accepted. Drop any other argument.
- `noskills purge` exits with code 1 when a category could not be fully removed,
  and names each path and the reason; it used to exit 0 and say nothing. A
  script treats exit 1 as a partial purge and reads the output.
- Purge's `agent-integration` category takes more files: the agent files for
  Codex, Copilot CLI, Kiro and OpenCode, Kiro's `noskills-*` steering files, the
  `.kiro/specs/<spec>/` and `.opencode/skills/<spec>.md` copies of each spec,
  noskills' section of AGENTS.md, and the noskills MCP server in
  `.codex/config.toml`, `.copilot/mcp.json`, `.kiro/settings/mcp.json` and
  `opencode.json`. A shared file left empty, such as a CLAUDE.md that only held
  the noskills section, is deleted, and so is a folder purge leaves empty. To
  get a file back, run
  `noskills purge restore latest manifest agent-integration`.
- Interactive `noskills purge` also asks about the workflow state
  (`.eser/.state/progresses/`) when no spec exists, and asks about the agent
  integration for any tool, not only Claude Code. No change needed.
- The PreToolUse hook refuses agent edits and Bash commands that change the
  `noskills` section of `.eser/manifest.yml`, leave the manifest unparseable,
  write under `.eser/.state/bin/`, or move or remove `.eser` or `.eser/.state`
  as a whole (`rm -rf .eser/.state`, `mv .eser x`), in every phase and session
  mode. Change that section yourself, run `noskills concern add` or
  `concern remove`, and use `noskills purge` for cleanup.
- The git guard applies to every Bash call, also when `NOSKILLS_SESSION` names a
  session that does not exist or a spec session with no spec, and a file edit
  under such a session is gated by the project state instead of allowed. Point
  `NOSKILLS_SESSION` at a live session, or start a free-mode session for ungated
  edits.
- With `allowGit` false, agent sessions (Claude Code through the SessionStart
  hook, and `noskills run`) refuse at exec time every git write to the project's
  repository and every push from any repository. That includes writes started by
  tools, such as `gh pr create`, `npm version` or lint-staged. A git command
  whose first argument is a global option the guard does not know (such as
  `--list-cmds=...`) is refused too. Set `allowGit: true` in
  `.eser/manifest.yml`, or run those commands outside the agent session.
- `allowGit` counts as on only when it is the boolean `true`, in the hooks,
  `noskills run` and `noskills sync`. Before: `allowGit: "yes"` turned the guard
  off. After: write `allowGit: true`.
- The git wrapper refuses a command when the noskills check does not answer
  within 30 seconds; it used to wait with no limit. If the check is slow because
  `command` is `npx eser@latest noskills`, set `command` in `.eser/manifest.yml`
  to an installed noskills, such as `eser noskills`.
- `noskills run` commits whenever `autoCommit: true` is set, also when
  `allowGit` is false. Its commits include untracked files, run at the project
  root and use the message `noskills: iteration N: <progress>`. Set
  `autoCommit: false` (or remove it) to keep the loop from committing.
- The session-start hook prints Claude Code's hook JSON instead of the compiled
  `noskills next` JSON. Claude Code and Codex read it natively; another reader
  takes `hookSpecificOutput.additionalContext` and strips its first line, or
  calls `noskills next` itself. Before: `{"phase":"DISCOVERY",...}`. After:
  `{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"[noskills] The current noskills state and instruction for this project:\n{...}"}}`.
- The PreToolUse hook's sub-agent reminder is in the hook's stdout JSON as
  `additionalContext` instead of on stderr. Read the JSON instead of scraping
  stderr.
- `noskills pack search` refuses a `noskills.packRegistry` that is not https
  (http only for loopback hosts), carries a user name or password, names an
  internal IP address, or redirects. Documents over 1 MiB, non-JSON documents
  and malformed entries are rejected and reported. Serve the registry over https
  at its final URL with entries that match `PackRegistryEntry`.
- `noskills spec <name> split` and the `split` answer to `next` refuse a child
  name that repeats or belongs to an existing spec, and create nothing; they
  used to overwrite that spec's state. Pick other names:
  `noskills spec checkout-flow split --into checkout-api "API" --into checkout-ui "UI"`.
- Generated `.cursorrules`, `.windsurfrules` and
  `.github/copilot-instructions.md` use `<prefix> spec <name> next` forms. Run
  sync again instead of editing the generated files.
- `noskills next` JSON no longer has `behavioral.urgency` or
  `restartInstruction`, and the TypeScript types `compiler.BehavioralBlock` and
  `compiler.ExecutionOutput` lost the fields. Read `restartRecommended` on the
  EXECUTING output and show your own notice. `behavioral.modeOverride` for
  DISCOVERY, DISCOVERY_REFINEMENT and SPEC_PROPOSAL is "plan mode", and the
  read-only rule appears once in `behavioral.rules`.
- `persistence.resolveState` and `persistence.requireSpecFlag` require the
  command prefix, and `resolveState`'s `specName` is no longer optional (pass
  `null` for the active state). A missing spec throws `SpecNotFoundError`, which
  has a `specName` field:

  ```typescript
  import * as noskills from "@eserstack/noskills/mod";

  // Before
  const state = await noskills.persistence.resolveState(root);
  // After: pass the manifest's `command`
  const state = await noskills.persistence.resolveState(
    root,
    null,
    "eser noskills",
  );
  ```

- Mixed versions: noskills-server and the `nextNoskillsStep` export of the
  native library return the new DISCOVERY and EXECUTING shapes (see
  `pkg/ajan/noskillsfx` below). Upgrade `@eserstack/noskills`, `@eserstack/ajan`
  and noskills-server together.
- `@eserstack/noskills/go-noskills` takes the project directory and uses the
  bridge's field names. It used to send `configDir` and read `sessionId` and
  `name`, which the native library never used or sent, so every call answered
  undefined fields. Before: `initNoskills()`, `newNoskillsSpec({ description })`
  returning `{ name }`, `nextNoskillsStep({ specName })`. After:
  `initNoskills({ root })` returning `{ root }`,
  `newNoskillsSpec({ root, description, specName? })` returning
  `{ specName, specFile }`, and `nextNoskillsStep({ root, specName, answer? })`.

#### @eserstack/noskills-client

- `storeCertFingerprint` and `loadCertFingerprint` take the daemon's base URL.
  Entries cached under the old `active` key are not read; the next attach
  fetches the fingerprint again:

  ```typescript
  import * as noskillsClient from "@eserstack/noskills-client";

  // Before: await noskillsClient.storeCertFingerprint(fingerprint);
  await noskillsClient.storeCertFingerprint(
    "https://localhost:4433",
    fingerprint,
  );
  ```

- `fetchAndPinCertFingerprint` and `getCertFingerprint` return `null` only when
  the daemon answers 404. A network error, another error status, a body that is
  not JSON or an invalid fingerprint throws `CertFingerprintError`, and a
  timeout throws `NoskillsTimeoutError`. Catch these where `null` used to mean
  "no pin".
- `storeCertFingerprint` throws `RangeError` for a value that is not 64 hex
  digits (colons and spaces are allowed), and `attachSession` for a `certHash`
  or `config.certHashes` entry that is not 32 bytes. Pass real SHA-256
  fingerprints.
- `attachSession` pins every `config.certHashes` entry, not only the first. Drop
  old hashes from the list if they must not be accepted any more.
- REST calls time out after 10 s (`registerProject` with a git URL: 300 s), and
  `attachSession` after 10 s, with `NoskillsTimeoutError`; they had no limit.
  Set `config.timeoutMs`, or pass `{ timeoutMs }` per call or in
  `AttachOptions`.

#### @eserstack/noskills-web

- `MuxHost` no longer has a public `server` field. Connect a browser WebSocket,
  after authenticating it, with `host.attachSocket(socket)`. Code that drove the
  mux server directly (`dispatch`, `getState`, `dispose`) creates its own with
  `mux.createServer` from `@eserstack/mux`.
- The spec page no longer shows a Start Execution button for a SPEC_APPROVED
  spec; it always answered 400 `Unknown action: start`. Start execution from the
  agent with `noskills spec <name> next`, or with `noskills run`.
- A route that throws answers 500 JSON
  `{ ok: false, error: "Request could not be completed", requestId }` instead of
  the runtime's default 500, and an `Action could not be completed` fault
  carries `requestId`. Use `requestId` to find the server log record.
- Server errors are written as `@eserstack/logging` records (JSON lines on
  stderr, category `noskills-web`) instead of `[noskills-web] reason: <error>`
  console lines. Read the JSON records, or pass your own `logger` to
  `startServer`.
- Ctrl+C runs the graceful shutdown on Node and Bun too, and the SIGINT listener
  is removed once the server stops. An embedder that relied on Node's default
  Ctrl+C exit while the server runs gets the shutdown instead.

#### @eserstack/codebase

- `versions()` rejects with `VersionWriteError` (with `targetVersion` and
  `failures`) when a `package.json` could not be written, and
  does not write `VERSION`. It used to resolve and report those packages as
  updated. Catch it, fix the listed files, then rerun with the explicit target:

  ```bash
  # Before: a failed write still reported success
  eser codebase versions minor
  # After: fix the files in error.failures, then pass error.targetVersion
  eser codebase versions target_version
  ```

- Validator help, `gh --help`, the `--write-baseline` result line of
  `validate-code-conventions` and `validate-runtime-js-apis`, and the output of
  `validate-docs`, `validate-mod-exports`, `validate-export-names`,
  `validate-circular-deps`, `validate-commit-msg`
  and the standalone `commitmsg` entry go through the shared CLI context. When
  stdout is not a TTY, that output is plain text on stderr instead of stdout.
  Capture both streams: `eser codebase validate-docs > report.txt` becomes
  `eser codebase validate-docs > report.txt 2>&1`.
- `eser codebase versions` prints its tables as plain aligned tables through the
  CLI context instead of `console.table` on stdout, with the columns
  name/version and name/from/to/changed and no index column. Capture with `2>&1`
  and parse the new columns, or call `versions()` or `showVersions()` and read
  the result object.
- Importing `@eserstack/codebase/validate-commit-msg` no longer starts loading
  the native bridge. A caller of the synchronous `validateCommitMsg()` gets the
  TypeScript rules (with different wording) unless the bridge is loaded first:

  ```typescript
  import * as ffiClient from "@eserstack/ajan/ffi/client";
  import * as commitMsg from "@eserstack/codebase/validate-commit-msg";

  await ffiClient.ensureLib(); // After: load the bridge before validating
  const result = commitMsg.validateCommitMsg("fix(cli): keep quoted args");
  ```

- For every file-tool validator, an empty `--exclude` value (a trailing
  `--exclude` or `--exclude=`) fails with exit code 1; it used to match every
  path, so nothing was checked. Repeated `--exclude` flags all apply, where only
  the last one did. Pass real patterns and drop extra flags you relied on being
  ignored.
- `validate-runtime-js-apis` runs in Go through the native library and has no
  baseline: `--write-baseline` is gone and every violation fails. It reports
  members of Node's global `process` (`process.*`, `globalThis.process.*`,
  optional chaining such as `globalThis.process?.cwd()` and an alias such as
  `const g = globalThis; g.process.env` included) outside
  `standards/cross-runtime/`, and every `Deno` or `Bun` reference in
  code, test files included. Text in comments and string literals never counts.
  Switch to `runtime` from `@eserstack/standards/cross-runtime`, or list scripts
  that run on Node by design in the step's `exclude`.
- `validate-package-configs` is removed, with its `./validate-package-configs`
  export and the Go `CheckPackageConfigs`: `package.json` is the only package
  config, so there is nothing to compare. Delete the step from your
  `.eser/manifest.yml`.
- The `package` loader reads `package.json` only. `ConfigFileTypes` lost
  `DenoJson`, `DenoJsonc`, `JsrJson` and `JsrJsonc`, and a `deno.json` or
  `jsr.json` beside a `package.json` is no longer merged in. Move the fields
  you need into `package.json`.
  `PackageConfig.imports` and the `"imports"` member of `PackageFieldName` are
  removed with them, and `eser codebase versions` bumps `package.json` only.
- The `./lint-plugin` export (the Deno lint rules `copyright-header`,
  `no-top-level-arrow-exports` and `prefer-private-fields`) is removed. Delete
  `"plugins": ["jsr:@eserstack/codebase/lint-plugin"]` from your `deno.json`;
  `validate-licenses` still checks the license headers.
- `validate()` of `./validation` also runs the new `validate-naming-and-todos`,
  which fails on snake_case declarations and on a TODO or FIXME comment
  without a task id such as `TODO(TASK-12)`, and which needs the native
  library. Fix the reports, or pass `skip: ["validate-naming-and-todos"]`.
- `eser codebase release` formats `CHANGELOG.md` with
  `node --run fmt -- CHANGELOG.md` instead of `deno fmt CHANGELOG.md`. In a
  repository without a `fmt` script, the changelog is committed as generated.
- `CliApp.jsrPackage` is removed from `cli-system`, leaving `npmPackage` as the
  package that provides a binary. Delete the field.
- `validate-code-conventions` has an `export-star` rule: `export * from` and
  `export type * from` fail unless the baseline allows them, and `||` defaults
  inside template `${...}` interpolations are reported. Replace each with named
  re-exports or `export * as name from`, or record existing ones with
  `eser codebase validate-code-conventions --write-baseline`:

  ```typescript
  // Before
  export * from "./parser.ts";
  // After
  export { parse, type ParseOptions } from "./parser.ts";
  ```

- `eser update` on Windows extracts with `%SystemRoot%\System32\tar.exe` instead
  of PowerShell `Expand-Archive`, which needs Windows 10 1803 or Windows Server
  2019 or later.

- The git-aware file walk (`walkSourceFiles`, the validators) throws when git
  cannot run instead of walking the directory, which listed gitignored files.
  On the WASM fallback the walk sends git's listing to the bridge. Install git
  or put it on `PATH`; a directory outside a git repository is still walked.

- `exitCli()` and `runStandaloneModule()` set the exit code and return
  (`Promise<void>`) instead of exiting the process (`Promise<never>`); the
  process exits on its own. Code after them now runs. Before:
  `await cliSupport.exitCli(result); // never returns`. After: end the entry
  point with it, or call `runtime.process.exit()` yourself after it.

- `syncReleaseNotes()` with `createIfMissing` and
  `eser codebase gh release-notes --create-if-missing` create a missing GitHub
  Release as a draft, as the Go `eser codebase gh release-notes --create` does;
  it used to be published at once. An existing release gets new notes only and
  keeps its draft state. Publish the draft once its assets are attached:
  `gh release edit <tag> --draft=false --latest`.

#### eser CLI (@eserstack/cli)

- Manifest scripts receive each forwarded argument as exactly one word, with
  `$VARS`, globs, `;` and `$()` kept literal; the shell no longer re-parses
  them. Pass separate words as separate arguments, and put any expansion in the
  script's command in `.eser/manifest.yml`:

  ```bash
  # Before: "--filter x" was split into two words
  eser test "--filter x"
  # After
  eser test --filter x
  ```

- Manifest scripts with `depends` run those dependencies first, in post-order
  and once each; they used to be skipped without notice. Remove any `depends`
  entry you do not want to run.
- A malformed manifest script entry stops the run with exit code 1 and a message
  naming the field: `null`, a list, an object without a `command` string, a
  non-string `description` or `workingDirectory`, or a `depends` that is not a
  list of names. Before: `depends: build`. After: `depends: [build]`.
- A failing dependency is reported on stderr as
  `script "<name>" did not run: its dependency "<dep>" exited with code N`
  instead of the stdout line `Script dependency ... failed`. Tools that read
  that line read stderr.
- The `bin.ts` entry point exits non-zero and prints the failure message when a
  command fails; it used to exit 0 on every run. Scripts see the real exit code.

#### @eserstack/workflows

- `run.main()` returns the usage errors
  (`specify -e <event> or -w <workflow-id>`, `no .eser/manifest.yml found`) as
  `error.message` of the failed `CliResult` instead of writing them to stderr. A
  direct caller prints the message:

  ```typescript
  import * as primitives from "@eserstack/primitives";
  import * as run from "@eserstack/workflows/run";

  const result = await run.main(["-e", "precommit"]);
  if (primitives.results.isFail(result)) {
    console.error(result.error.message); // After: print it yourself
  }
  ```

- `WorkflowTool.run` takes a second argument, `context: WorkflowToolContext`
  (`{ timeoutMs, signal }`), and the engine always passes it. Code that calls a
  tool itself passes a context:

  ```typescript
  // Before
  await tool.run(options);
  // After
  await tool.run(options, {
    timeoutMs: 60_000,
    signal: AbortSignal.timeout(60_000),
  });
  ```

- Shell step commands are stopped at the step timeout, 60 s by default; with the
  native library loaded the timeout never fired before. Set `timeout` (seconds)
  on steps that need longer: `timeout: 600`.
- A step `timeout` must be a number of seconds above 0 and at most 2147483. A
  string, zero, a negative number, `.nan` or `.inf` throws
  `Invalid step config for '<step>': timeout must be a number of seconds ...`,
  and `RunOptions.defaultTimeout` outside (0, 2147483647] makes `runWorkflow`
  return a `WorkflowError`. Before: `timeout: "30"`. After: `timeout: 30`.
- A step timeout reads
  `Step 'x' ran past its Ns timeout; raise the step's timeout option (in seconds) to give it more time`
  instead of `Step 'x' timed out after Ns`, and the run waits up to 5 s for the
  tool to stop. Update code that matches the old message.
- With `--fix --dry-run`, a shell step runs `command`, not `fixCommand`, which
  used to write files during a dry run. Drop `--dry-run` to apply shell fixes.
- The shell tool's `workingDirectory` is resolved against the run root (the
  `--config` directory) instead of the process working directory. Write it
  relative to the project root, or as an absolute path.

- `--only` (`RunOptions.only`) matches a shell step's `name` as well as a tool
  name, and a filter that selects no step fails: `runByEvent` and
  `runWorkflowWithConfig` return
  `No step matches --only '<filter>': pass a tool name or a shell step's name. Steps: ...`
  and `eser workflows run` exits 1 instead of printing `All checks passed!`.
  Pass a tool name or a shell step's name, such as `--only go-lint`.

#### @eserstack/ai

- `ContentBlock` has a `ThinkingBlock` (`kind: "thinking"`), `StreamEvent` a
  `ThinkingEvent`, and `StopReason` the value `"refusal"`. An exhaustive
  `switch` over them without a `default` no longer compiles. Add the cases, and
  treat `"refusal"` as a declined request, not an answer:

  ```typescript
  // After: check for a refusal before you use the text
  if (result.stopReason === "refusal") {
    return reportRefusal(result);
  }
  ```

- Stop reasons: Anthropic `refusal`, OpenAI `content_filter` and
  `message.refusal`, Gemini and Vertex AI safety, blocklist and recitation
  reasons and blocked prompts, the claude-code CLI's `refusal`, and ACP
  `refusal` are now `"refusal"`; they used to be `"end_turn"` or `"stop"`.
  Anthropic `model_context_window_exceeded` is `"max_tokens"`. Gemini and Vertex
  AI turns that call a tool end with `"tool_use"`, and unknown OpenAI and Gemini
  reasons are `"stop"`. Check for `"refusal"` before you use the text, and
  accept `"tool_use"` where you compared with `"end_turn"` after a tool call.
- A `json_schema` `responseFormat` with a missing or non-object schema fails
  before sending with `BadRequestError`, on every provider; it used to be sent
  without the schema. Anthropic now sends the schema as `output_config.format`,
  so a schema outside the subset Claude accepts (for example an object without
  `additionalProperties: false`) gets a 400 from the API. Pass a JSON Schema
  object that follows the provider's limits, or use `json_object`:

  ```typescript
  const options = {
    // Before: { type: "json_schema" } was accepted and the schema ignored
    responseFormat: {
      type: "json_schema",
      jsonSchema: {
        type: "object",
        properties: { title: { type: "string" } },
        required: ["title"],
        additionalProperties: false,
      },
    },
  };
  ```

- claude-code with a `json_schema` format passes `--json-schema` to the CLI, and
  `generateCommitMessage` on claude-code passes `--effort low`; a claude CLI
  without these flags rejects the call (2.1.289 has them). The reply text is the
  structured output, and `streamText` yields it as one `content_delta` after the
  CLI exits. Update the claude CLI, and parse `ai.text(result)` as JSON.
- Capabilities: Anthropic models declare `structured_output` and `reasoning`;
  the Gemini bridge model declares `audio`, `structured_output` and `reasoning`,
  the OpenAI bridge model `audio`, and the Vertex AI bridge model no longer
  declares `batch_processing`. `getByCapability("batch_processing")` no longer
  returns a Vertex AI bridge model, which never had batch methods.
- `aiTextSource` (`@eserstack/ai/streams`) fails its stream with the error of a
  `streamText` error event; it used to end normally with partial text. Handle
  the rejection of `pipeline().run()`, or use `aiSource` to receive error events
  as data.
- `eser ai ask`: a value flag with no value (`-p`, `-m`, `--max-tokens`) and a
  `--max-tokens` that is not a positive whole number exit 1 with a message.
  Before: `eser ai ask -m` ignored the flag. After: pass a value, as in
  `eser ai ask "your prompt" -m your_model_id`.
- The Anthropic adapter needs `@anthropic-ai/sdk` 1.7 or later, which calls the
  API with version `2026-10-21` and sends the API key as
  `Authorization: Bearer` instead of `X-Api-Key`. A proxy or gateway behind a
  custom `baseUrl` that reads `X-Api-Key` has to read the bearer token instead.
  The adapter already left out `temperature` and `topP`, which that version
  rejects.
- The Gemini and Vertex AI adapters need `@google/genai` 3.0 or later and pin
  the API version to `v1beta` and `v1beta1`, the versions the Go adapters call,
  so `GOOGLE_GENAI_API_VERSION` no longer changes it.

#### @eserstack/kit

- `eser kit clone` in whole-repo mode fails when the GitHub tarball expands past
  256 MiB or holds more than 20,000 entries, counting entries outside a subpath.
  Raise the limits for a larger template:
  `eser kit clone gh:owner/repo --max-bytes 536870912 --max-entries 40000`, or
  set `ESER_KIT_MAX_BYTES` and `ESER_KIT_MAX_ENTRIES`.
- Tar entries that are not regular files (symlinks, hard links, devices, pax and
  GNU metadata) are skipped, and zero-byte files such as `.gitkeep` are now
  written. A template that relied on a symlink creates it in a post-install
  command.
- Post-install commands stop after 10 minutes
  (`DEFAULT_POST_INSTALL_TIMEOUT_MS`) and fail with `PostInstallError`
  (`exitCode` null, `timeoutMs` set); they used to run without limit. A recipe
  that needs longer passes a larger limit:

  ```typescript
  import * as recipes from "@eserstack/kit/recipes";

  await recipes.applier.applyRecipe(recipe, {
    cwd: ".",
    registryUrl,
    postInstallTimeoutMs: 30 * 60 * 1000, // After: 30 minutes
  });
  ```

- The handler error types (`AddRecipeError`, `UpdateRecipeError`,
  `NewProjectError`, `CloneRecipeError`, `ListRecipesError`) have a required
  `cause: unknown` on their `RegistryError`, `ApplyError` and `FetchError`
  variants, and `message` is the multi-line cause chain. Code that builds these
  values, such as a test fake, adds `cause`. `add`, `new` and `update` report a
  registry load failure as `_tag: "RegistryError"` (it was `"ApplyError"`), and
  `clone` reports a `recipe.json` failure as `_tag: "FetchError"`. Match `cause`
  with `instanceof RegistryLoadError` or `RecipeLoadError` for details:

  ```typescript
  // Before
  if (error._tag === "ApplyError") reportRegistryProblem(error.message);
  // After
  if (error._tag === "RegistryError") reportRegistryProblem(error.message);
  ```

- `fetcher` and `applier` throw named classes instead of plain `Error` with
  message text: `RegistryLoadError`, `RegistryRequestError`, `RecipeLoadError`,
  `RecipeApplyError`, `RecipePathTraversalError`, `PostInstallError`, and a
  `TypeError` for a missing whole-repo specifier. `detectLocalRegistry` throws
  `RegistryLoadError` when a candidate path cannot be checked for a reason other
  than a missing file. Before: matching
  `error.message.includes("Could not reach registry")`. After:
  `error instanceof recipes.fetcher.RegistryLoadError`.
- Every kit command prints its failure message on stderr, and `eser kit new`
  without a template exits 1 when the registry cannot be loaded (it exited 0).
- Cloning a whole repository with `eser kit clone` extracts the tarball through
  the native library, and fails with "extract tarball: the eser-ajan native
  library is unavailable" without it, the WASM fallback included. Install
  `@eserstack/ajan` with its platform package, or set `ESER_AJAN_LIB_PATH`.

#### @eserstack/posts

- `eser posts login --password=...` (and a bare `--password`) fails with exit
  code 1, and `login` rejects unknown flags and positional arguments. Put the
  Bluesky credentials in the environment or in `.env.local`:

  ```bash
  # Before
  eser posts login --platform=bluesky --handle=you.bsky.social --password=your_app_password
  # After
  export BLUESKY_IDENTIFIER=you.bsky.social BLUESKY_APP_PASSWORD=your_app_password
  eser posts login --platform=bluesky
  ```

- `eser posts login --platform=twitter` waits up to two minutes for the loopback
  redirect (or a pasted redirect URL) and saves the tokens, instead of printing
  a URL and a `login-callback` hint. Complete the browser authorization while
  the command waits.
- `PostsConfig.ai.provider` is removed and `AI_PROVIDER` is no longer read;
  translation uses Anthropic whenever `ANTHROPIC_API_KEY` is set. Delete reads
  of `config.ai.provider` and any `AI_PROVIDER` setting.
- `loadPostsConfig()` returns `undefined` instead of `""` for an empty
  `TWITTER_CLIENT_ID`, `TWITTER_CLIENT_SECRET`, `BLUESKY_IDENTIFIER`,
  `BLUESKY_APP_PASSWORD` or `ANTHROPIC_API_KEY`. Before:
  `config.twitter.clientId === ""`. After:
  `config.twitter.clientId === undefined`.
- Setting `TWITTER_CLIENT_SECRET` makes X token requests send HTTP Basic client
  authentication. Set it only for a confidential X client; leave it unset for a
  public Native App client.
- `TwitterSocialApi` rejects post IDs that are not 1 to 19 decimal digits. Pass
  the numeric ID from the post URL, not the URL.
- `handlers.composeTweetHandler`, `translateAndPostHandler`,
  `postThreadHandler`, `getTimelineHandler` and `getUsageHandler`, called
  without a platform in a context that has `tokenStore` and `auths`, run inside
  `withFreshTokens` for the first platform in `ctx.auths`, and fail with
  `AuthRequiredError` when it has no saved tokens. Pass the platform, save
  tokens for the first platform, or leave `tokenStore` and `auths` out to manage
  tokens yourself.
- `handlers.composePostToAllHandler` without auth providers fails with
  `FanOutPartialError` when any platform fails, and fails when no platform is
  configured; it returned the successes, or `ok([])`. Handle
  `FanOutPartialError` (`posted`, `failed`, `totalPlatforms`) on this path too.
- `PostService.composePostToAll` publishes on one platform after another in
  connection order instead of all at once, so a cross-post takes the sum of the
  platforms' latencies.
- `handlers.searchPostsAllHandler` and `getUnifiedTimelineHandler` with auth
  providers ask each platform for 10 posts (`DEFAULT_MAX_RESULTS_PER_PLATFORM`)
  when `maxResultsPerPlatform` is not given. Pass it for another count.
- `FanOutPartialError` and `ThreadPartialError` messages changed. Match on
  `error.code` (`FANOUT_PARTIAL`, `THREAD_PARTIAL`) or `instanceof`, not on the
  text. When a thread stops partway, `eser posts thread` prints one error line
  with that message, then the published posts, instead of
  `Thread partially posted: k/n succeeded` and `Failed at index i: <cause>`.
- Agent tool responses: a failed `compose_post_all` returns
  `{ error, posted, failed }` and a failed `post_thread` returns
  `{ error, posted, failedIndex, cause }` instead of the message string, and
  `repost`, `undo_repost`, `bookmark_post` and `remove_bookmark` return
  `content: null` instead of `undefined`. Tool calls whose arguments do not
  match the schema (undeclared arguments, empty text or query, malformed post
  IDs) come back as `isError` without running. Code that reads
  `ToolCallResponse.content` handles these objects and `null`.
- `eser posts reply` without `--platform` replies on the first configured
  platform instead of always on X. Pass `--platform=twitter` to keep X.
- `BluekysSocialApi` is renamed `BlueskySocialApi`; the old name stays as a
  deprecated alias for one release.
- `TWITTER_API_BASE_URL`, `BLUESKY_PDS_HOST` and `POSTS_TOKEN_STORE_PATH` are
  read from the process environment only, never from `.env` files. The two
  URLs must be absolute `https://` URLs (`http://` only for a loopback host),
  and the token store path must be absolute or start with `~/`; any other
  value throws. Export them in the shell instead of a `.env` file.
- `AuthProvider.getAuthorizationUrl()` answers an `AuthorizationRequest` with
  a required `state` beside `url` and `codeVerifier`. A custom provider returns
  the OAuth `state` it put in the URL.

#### @eserstack/shell

- Flags are parsed with `node:util` `parseArgs` instead of `@std/cli`.
  `buildParseOptions` returns the `parseArgs` options (one `ArgOption` per flag
  name) instead of `{ boolean, string, alias, default }`, and `extractFlags`
  takes the parsed `values` record. A `string[]` flag collects every
  occurrence instead of keeping the last one, an unknown `--flag` no longer
  takes the next argument as its value, and numeric positionals stay strings.
  Declare every flag a command reads, and parse with `parseFlags` or the new
  `parseArgs` of `./args/flags`:

  ```typescript
  import * as flags from "@eserstack/shell/args/flags";

  // Before: --name a --name b gave name: "b"
  // After
  const parsed = flags.parseFlags(
    ["--name", "a", "--name", "b"],
    [{ name: "name", type: "string[]", description: "Names" }],
  );
  // parsed.flags.name is ["a", "b"]
  ```

- A command that does not run to an exit code throws
  `shell.exec.CommandRunError`, even with `noThrow()`: a missing program or
  working directory, a request the native library rejects, or a timeout. On the
  runtime spawn path it used to be the runtime's own error
  (`Deno.errors.NotFound`, Node's `ENOENT`), now in `error.cause`; with the
  native library, `spawn()` used to retry through the runtime. A timeout on the
  runtime path used to be a `CommandError` with the killed process's exit code.
  Catch the new class:

  ```typescript
  import * as shell from "@eserstack/shell";

  try {
    await shell.exec.exec`git fetch origin`.timeout(30_000).spawn();
  } catch (error) {
    // Before: error instanceof Deno.errors.NotFound, or a CommandError on timeout
    if (error instanceof shell.exec.CommandRunError) {
      console.error(`git did not finish: ${error.message}`, error.cause);
    }
  }
  ```

- The native library looks programs up on the `PATH` the process started with.
  Pass an absolute path for a program found only through a `PATH` changed later.
- `timeout(ms)` and the constructor's `options.timeout` throw `RangeError` for
  0, negative values, `NaN`, `Infinity` and values above 2147483647. Before:
  `.timeout(0)` meant no limit. After: pass a positive number of milliseconds.
- A command with captured output and no `timeout()` stops after 10 minutes on
  the runtime path too. Pass a larger `timeout()` for longer commands.
- `goExec` errors are `CommandRunError`, still an `Error` subclass.

- `shell.tui.readKeypressFFI`, `setStdinRawFFI`, `getTerminalSizeFFI` and the
  `KeypressFFIEvent` and `TerminalSize` types are removed: they read the
  terminal through Go, which Node's own stdin silently stops. Read keys and
  resizes through Node:

  ```typescript
  import * as shell from "@eserstack/shell";

  // Before: for await (const event of shell.tui.readKeypressFFI(signal))
  await shell.tui.withRawMode(async () => {
    for await (const event of shell.tui.readTerminalEvents(signal)) {
      // event.name === "resize" carries event.cols and event.rows
    }
  });
  // Before: await shell.tui.getTerminalSizeFFI()
  const size = shell.tui.terminal.getTerminalSize();
  ```

#### @eserstack/standards

- `routes.matchPattern`, `matchRoute` and `findMatchingRoute` return params
  percent-decoded, and a catch-all also matches its bare prefix. Pass the
  pathname percent-encoded, as `URL.pathname` gives it, and remove your own
  `decodeURIComponent`, or values with `%` get decoded twice. List a route for
  `/docs` before the catch-all if `/docs` should reach another route:

  ```typescript
  import * as standards from "@eserstack/standards";

  const params = standards.routes.matchRoute(
    "/stories/hello%20world",
    "/stories/[slug]",
  );
  // Before: decodeURIComponent(params.slug); After: params.slug is "hello world"
  standards.routes.matchRoute("/docs", "/docs/[...path]");
  // Before: null; After: { path: [] }
  ```

- `cross-runtime`: `Runtime` has a required `http`, `RuntimeProcess` has
  `addSignalListener`, `removeSignalListener` and `isStandalone`, `RuntimeFs`
  has `statSync`, and `RuntimeCapabilities` has
  `http: boolean`. A hand-built runtime or mock no longer type-checks. Spread
  the real objects and override what you need, add `http: false` to capability
  literals, or build the mock with `await createRuntime({ ... })`:

  ```typescript
  import * as standards from "@eserstack/standards";

  const { runtime } = standards.crossRuntime;

  // Before: const fakeProcess = { cwd: () => "/tmp", ... };
  const fakeProcess = { ...runtime.process, cwd: () => "/tmp" };
  ```

- `runtime.process.stdout` and `stderr` attach to the process stream on the
  first write, and `stdin` on the first read, so closing one before use no
  longer ends the process stream. To end a stream, write to it first or call
  the Node API.
- The `./cross-runtime/deno` and `./cross-runtime/bun` exports are removed,
  with `createDenoRuntime` and `createBunRuntime`. `RuntimeName` lost `"deno"`
  and `"bun"`, `CliInvoker` lost `"deno"`, `"bun"` and `"bunx"`, and
  `CliRuntime` lost `"deno"` and `"bun"`. Import the Node adapter or the
  facade:

  ```typescript
  // Before
  import { createDenoRuntime } from "@eserstack/standards/cross-runtime/deno";
  // After
  import * as standards from "@eserstack/standards";

  const { runtime } = standards.crossRuntime;
  ```

- `RuntimeCapabilities` lost `kv`, which no API stood behind. Remove reads of
  `runtime.capabilities.kv`.
- `HttpHandler` is `(request, info) => Response`, with `info.remoteAddr`
  (`{ hostname, port }` or `null`). Handlers that take only `request` keep
  compiling; code that calls a handler itself passes the info:
  `handler(request, { remoteAddr: null })`. `ServeOptions` gained `onListen`.
- `detectInvoker` lost its `mainModule` parameter; it takes
  `(execBasename, runtimeName, argv, envVars, isDevContext?)`.
  `CliCommandOptions.jsrPackage` is removed.
- `shared` no longer exports `mapStdioToDeno`, `getDenoStdioOptions` and
  `DenoStdioMode`, and `web-streams` no longer exports `createFileSinkWritable`
  and `FileSinkLike`. They served the dropped runtimes only; delete the calls.
- An aborted `runtime.exec.spawn` or `spawnChild` resolves with the failed
  result instead of rejecting. Check `result.success` (or the exit code) where
  you caught the rejection. `runtime.fs.makeTempDir()` without a prefix creates
  the directory inside the system temp directory.
- `runtime.fs` throws `PermissionDeniedError` for `EACCES` and `EPERM`, with
  the Node error as its `cause`, instead of the Node error itself. Before:
  `error.code === "EACCES"`. After:
  `error instanceof standards.crossRuntime.PermissionDeniedError`.
- `compareSemanticVersions` takes the `SemVer` and `Range` objects of the
  `semver` npm package instead of those of `@std/semver`. Build them with
  `new semver.SemVer("1.2.3")` and `new semver.Range("^1.2.0")`.

#### @eserstack/laroux

- Pages and layouts receive a `request` prop (`PageProps`, `LayoutProps`). Type
  them with the laroux types:

  ```typescript
  import type * as React from "react";
  import type * as laroux from "@eserstack/laroux";

  // Before: export function StoryPage(props: Record<string, unknown>)
  export function StoryPage(props: laroux.PageProps) {
    /* ... */
  }
  // Before: export function RootLayout(props: { children: React.ReactNode })
  export function RootLayout(props: laroux.LayoutProps<React.ReactNode>) {
    /* ... */
  }
  ```

- `matchRoute` and `findMatchingRoute` decode params and let a catch-all match
  its bare prefix, as in `@eserstack/standards` above. Remove your own
  `decodeURIComponent` on params.
- `buildPictureSources` takes one options object (`PictureSourcesOptions`):

  ```typescript
  import * as laroux from "@eserstack/laroux";

  // Before
  laroux.buildPictureSources(basePath, ext, ["avif", "webp"], srcSet, sizes);
  // After
  laroux.buildPictureSources({
    ...laroux.parseImageSrc(src),
    formats: ["avif", "webp"],
    srcSet,
    sizes,
  });
  ```

- `buildPlaceholderStyles` writes `backgroundImage` as a quoted, escaped
  `url("...")` instead of `url(...)`. Only code that compares the exact string
  changes.
- `DEFAULT_BROWSER_SHIMS` gives client bundles a real `@eserstack/logging` that
  writes Warning and above to the browser console, instead of a no-op. To keep
  the browser silent, call `config.configure()` with a higher `lowestLevel` in
  client code, or map `@eserstack/logging` to another module in the app's
  `browserShims`.
- The chunk manifest types (`ChunkManifest`, `ComponentChunkInfo`, `FileInfo`)
  live in `@eserstack/laroux` (root and `./chunk-manifest`);
  `@eserstack/laroux-bundler` still re-exports them. Before: `ChunkManifest`
  from laroux-bundler. After: `laroux.ChunkManifest`.

#### @eserstack/laroux-react

- Server action results arrive as an RSC stream (`text/x-component`) instead of
  JSON, and the client bootstrap accepts only that content type. Deploy
  laroux-server and laroux-react from the same release. A newer client with an
  older server fails each call with an error saying to run the same laroux
  version on both sides. Custom code that read JSON from `/_rsc` decodes the
  body instead:

  ```typescript
  import * as larouxClient from "@eserstack/laroux-react/client";

  // Before: const result = await response.json();
  if (response.body !== null) {
    const result = await larouxClient.createValueFromReadableStream(
      response.body,
    );
  }
  ```

- RSC wire format: a string in a J chunk that starts with `$` is sent with a
  second `$`, values JSON cannot hold travel as tags (`$D`, `$n`, `$Q`, `$W`,
  `$undefined`, `$NaN`, `$Infinity`, `$-Infinity`, `$-0`; see
  `protocol.RSC_VALUE_TAGS`), and array children are `"$<id>"` references. A
  custom RSC parser strips the extra `$` and decodes the tags, or uses
  `@eserstack/laroux-react/client`.
- `createFromReadableStream` and `createHybridRSCTree` fail every pending chunk
  when the stream fails or ends without it; its Suspense boundary used to wait
  forever. Render an error boundary above Suspense boundaries that stream data.
- `Link` has no `prefetch` prop; it was accepted and ignored. Before:
  `<Link href="/about" prefetch>`. After: `<Link href="/about">`.
- `Link` runs the app's `onClick` on every click before it decides anything, and
  `event.preventDefault()` there stops its client navigation. An `onClick` that
  assumed a client navigation checks `event.defaultPrevented` or the href.
  Clicks with a `target` other than `_self`, with `download`, or with a
  non-primary button are left to the browser.
- `Link` writes `data-laroux-link` (and `data-laroux-scroll="false"` with
  `scroll={false}`) on its anchor, and the client bootstrap handles clicks on
  them, so a `Link` that a server component renders now navigates on the client
  instead of loading the whole page. Render a plain `<a>` for a full page load.
- `Image` has no `onError` handler and no `data-onerror` attribute; it renders
  the fallback as `data-laroux-fallback`, which laroux's client bootstrap
  applies, resolved to an absolute URL and only with an `http`, `https`,
  `data` or `blob` scheme. An empty `src` with a fallback renders the fallback
  directly. A React
  app that renders `Image` without laroux's bootstrap adds its own error
  listener that reads `data-laroux-fallback`. `buildFallbackHandler()`, which
  built the `onerror` string, is removed from `.` and `./image`; delete the
  calls.
- `ModuleLoader` returns `unknown` instead of `any`. Narrow the result before
  you render it.
- The client bootstrap that laroux-bundler copies into the build imports
  `@eserstack/laroux/navigation`, and laroux-react no longer depends on
  laroux-bundler. Add `@eserstack/laroux` to the app's dependencies.
- Client log records carry their fields as logger properties set with
  `with(...)` instead of an `args` attribute. Custom sinks read
  `record.properties` instead of `record.args`.

#### @eserstack/laroux-bundler

- A `page.tsx`, `layout.tsx`, `route.ts` or `proxy.ts` in or below a directory
  whose name starts with `_` is no longer routed; only `_` file names were
  skipped. Rename `src/app/routes/_private/` to `src/app/routes/private/` if it
  was meant to be public.
- `build()` uses only the adapters you pass. `BuildPlugins` has optional
  `cssProcessor`, `fontOptimizer` and `imageOptimizer` with no-op defaults, and
  `BuildContext` requires them (`createBuildContext` fills them in). CSS modules
  go through the CSS plugin you pass, so without one `@apply` in a CSS module is
  not expanded:

  ```typescript
  import * as fonts from "@eserstack/laroux-bundler/adapters/fonts";
  import * as lightningcss from "@eserstack/laroux-bundler/adapters/lightningcss";
  import * as sharp from "@eserstack/laroux-bundler/adapters/sharp";
  import * as tailwind from "@eserstack/laroux-bundler/adapters/tailwindcss";

  // After: add these to the plugins you pass to build()
  const plugins = {
    css: tailwind.createTailwindPlugin({
      globalCssPath: "src/app/styles/global.css",
    }),
    cssProcessor: lightningcss.lightningCssProcessor,
    fontOptimizer: fonts.googleFontOptimizer,
    imageOptimizer: sharp.sharpImageOptimizer,
  };
  ```

- `scanRoutes(routesDir, projectRoot, forceRescan?)` is
  `scanRoutes(routesDir, projectRoot, { cache? })` and keeps no module-level
  cache. `invalidateRouteCache`, `getGlobalBuildCache` and
  `resetGlobalBuildCache` are removed, and `BuildCache` keys route scans by
  directory (`getRouteScan(routesDir, mtime)`,
  `setRouteScan(routesDir, scan, mtime)`):

  ```typescript
  import * as larouxBundler from "@eserstack/laroux-bundler";

  // Before
  invalidateRouteCache();
  const routes = await scanRoutes(routesDir, projectRoot, true);
  // After
  const cache = new larouxBundler.BuildCache();
  cache.invalidateFile(changedPath);
  const routes = await larouxBundler.scanRoutes(routesDir, projectRoot, {
    cache,
  });
  ```

- `FrameworkPlugin.getClientBundlerPlugins` and `getServerBundlerPlugins` are
  removed; the build never called them. Delete them from custom plugins.
- Client bundles always use rolldown; `bundlerBackend` selects only the server
  bundle's backend. `RuntimeBundler` bundles with rolldown, applies the new
  `browserShims` option (default `DEFAULT_BROWSER_SHIMS`), and resolves from
  `config.projectRoot` instead of the working directory. Pass the real
  `projectRoot`, and `browserShims` to match a custom production setting.
- `BuildConfig.noCssModuleAutoReference`, which was ignored, is honoured: with
  it, the Tailwind plugin adds no `@reference` to CSS modules. Remove the
  setting if you relied on the injection.
- The chunk manifest is `<distDir>/client/manifest.json`, written after every
  other step, so a running or failed build has none. Read
  `dist/client/manifest.json` instead of `dist/manifest.json`.
- `createClientEntry` copies the laroux-react bootstrap to
  `<distDir>/_laroux-react/` with its package layout, and `_client-entry.tsx`
  imports `./_laroux-react/client/bootstrap/entry.tsx`. Code that read
  `<distDir>/entry.tsx` reads the new path.
- `validateBuildIsolation` in strict mode throws `BuildIsolationError` with a
  `violations` field and no longer logs each violation first:

  ```typescript
  import * as larouxBundler from "@eserstack/laroux-bundler";

  try {
    await larouxBundler.validateBuildIsolation(projectRoot, "dist", startedAt, {
      strict: true,
    });
  } catch (error) {
    if (error instanceof larouxBundler.BuildIsolationError) {
      report(error.violations); // After: read the violations here
    }
  }
  ```

- `BuildResult` has a required `buildId: string`. Code that builds a
  `BuildResult` itself, such as a test fake, sets it; `build()` and
  `ensureBuildIsReady()` fill it in.
- `build()` writes `_generated-routes.ts` with page and layout imports that end
  in `?v=<buildId>`. A tool that reads that file as text allows the query;
  `generateRouteFile()` without the new `moduleVersion` option still writes
  plain specifiers.
- `bundlerBackend` accepts only `"rolldown"`, which is now the default, and
  `BundleOptions.platform` is `"browser"` or `"node"` (no `"deno"`). A build no
  longer copies the project's `deno.json` and `package.json` into
  `dist/server`. Drop `bundlerBackend: "deno-bundler"` and
  `platform: "deno"` from your config.
- The import map is read from `package.json` only. `ImportMapEntry` is
  `{ specifier, target, version }`, with the bare specifier as `target`
  (`react`, not `npm:react@^19`); its `source`, `isNpmPackage`, `isJsrPackage`
  and `isLocalPath` fields are removed. `ImportMap` has no `hasDenoJson`, and
  `ImportMapResolverOptions` has no `importMap` option; drop it from the
  plugin's options.

#### @eserstack/laroux-server

- `startServer` throws `BuildFailedError` when its pre-serve build fails, and
  `laroux build`, `dev` and `serve` exit with code 1; they used to serve a stale
  or empty `dist/`. Fix the build, or catch the error where you must keep
  running:

  ```typescript
  import * as larouxServer from "@eserstack/laroux-server";

  try {
    await larouxServer.startServer(options);
  } catch (error) {
    if (!(error instanceof larouxServer.BuildFailedError)) throw error;
    // After: decide here what a failed build means for your process
  }
  ```

- `startServer` loads the generated routes file, the root layout, the API route
  and proxy registries and the actions manifest before it serves. A module among
  them that fails to load, or a missing root layout, stops startup with that
  error; requests used to fail later. In dev, the same failure after a rebuild
  keeps the previous pages and sends HMR clients an error. Fix the reported
  module, or add `src/app/layout.tsx`.
- `ServerOptions` takes `cssProcessor`, `fontOptimizer` and `imageOptimizer`,
  and the build no longer runs Lightning CSS, Google Fonts self-hosting or sharp
  unless you pass them. The `laroux` CLI passes them; a programmatic caller adds
  them as in the laroux-server README:
  `cssProcessor: lightningcss.lightningCssProcessor`,
  `fontOptimizer: fonts.googleFontOptimizer`,
  `imageOptimizer: sharp.sharpImageOptimizer`.
- `clearRoutesCache` is removed: each server keeps its own route list and
  reloads it after a successful dev rebuild. Delete the calls.
- The server listens on `server.host` (default `localhost`); under Deno it
  listened on every interface whatever the setting. In a container or a VM, set
  the host so that clients outside can reach it:

  ```typescript
  // laroux.config.ts
  import type { UserConfig } from "@eserstack/laroux/config";

  const config: UserConfig = { server: { host: "0.0.0.0" } };
  export default config;
  ```

- `POST /_rsc` runs only the exports that the actions manifest lists and that
  carry React's server-reference marker, and answers 404 for any other id. It
  refuses a body over 1 MiB (`ACTION_MAX_BODY_BYTES`) with 413, and a
  cross-site request with 403: `Sec-Fetch-Site` must be `same-origin` or
  `none`, or, without it, `Origin` must equal the origin of the request URL.
  Behind a proxy that rewrites the host, pass the public origin through to the
  request URL, or a browser that sends only `Origin` is refused.
- `GET /rsc?pathname=/p` runs the proxy chain of `/p`, the page it renders,
  instead of the chain of `/rsc`, and the proxies get a request for the page
  URL. Move a proxy that matched `/rsc` to the page paths it guards.
- Page and `route.ts` params arrive percent-decoded, and API routes use the page
  matcher, so a catch-all also matches its prefix (`/docs` and `/api/docs/`).
  Remove `decodeURIComponent` on params, and validate a param before it reaches
  a file path or a query:

  ```typescript
  // Before
  const slug = decodeURIComponent(ctx.params.slug as string);
  // After
  const slug = ctx.params.slug as string;
  ```

- `renderApp` is typed as
  `renderApp(Layout: ComponentType<LayoutProps<ReactNode>>, Page: ComponentType<PageProps>, props?)`,
  and server-component pages and layouts receive `request`. Type them with
  `laroux.PageProps` and `laroux.LayoutProps<React.ReactNode>`.
- Server action calls answer with an RSC stream (`text/x-component`) instead of
  JSON (see `@eserstack/laroux-react` above), and the RSC-Action 404 body is
  `{"error":"Action not found"}` without the id.
- `streamToResponse()` and `renderRSCResponse()` no longer send
  `Access-Control-Allow-Origin: *` or the other CORS headers. Same-origin
  clients need nothing. A deployment that serves the RSC payload to another
  origin adds CORS for that origin, for example with
  `http.middlewares.cors.cors({ origin: ["https://app.example.com"] })`.
- The render fallback holds `SSR_ERROR_MESSAGE` and a correlation id
  (`data-error-id`) instead of `SSR Error: <error.message>`. Look the error up
  in the server log by its `correlationId`.
- The static routes no longer serve `dist/server/`, `dist/_bundle_src/`,
  `dist/_laroux-react/`, `dist/_client-entry.tsx` or
  `dist/transform-manifest.json`, under any letter case. Put files the browser
  must fetch in `public/` or `dist/client/`.
- `invokeAction()` (`./action-registry`, deprecated) rejects with
  `ServerActionError` for an unknown id and for a throwing action, and no longer
  logs. Match `instanceof ServerActionError`, read `error.cause` for the
  action's own error and `error.actionId` for the action, and log in the caller.
- `laroux init` scaffolds the `laroux-app` kit recipe instead of cloning
  `gh:eser/laroux-template-{minimal,blog,dashboard,docs}`, and none of those
  repositories exists. `--template` accepts `minimal` only; `blog`, `dashboard`
  and `docs` had no source and fail with the list of available templates. Use
  `minimal`, or drop `--template`. `init` stops at a folder that is not empty;
  pass `--force` to write over it:

  ```bash
  # Before
  laroux init my-blog --template blog
  # After
  laroux init my-blog
  ```

#### @eserstack/laroux-runtime

- The package is removed (see Runtime, toolchain and distribution above); its
  4.5.x versions stay available. Build apps on `@eserstack/laroux` and
  `laroux`.

#### @eserstack/app-runtime

- `AppRuntime.awaitAll()` empties the queue before it waits: a rejected
  operation is reported once instead of on every later call, and work queued
  during the wait is kept for the next call. Handle the first rejection.

#### @eserstack/http

- `adapter.fromRequest` limits bodies to 1 MiB by default. A larger body returns
  `results.fail(RequestBodyTooLargeError)` with status 413, and an invalid
  `maxBodyBytes` throws `RangeError`. Raise the limit, or stream `req.body`
  yourself for uploads:

  ```typescript
  import * as http from "@eserstack/http";

  // Before
  const request = await http.adapter.fromRequest(req);
  // After: allow 10 MiB
  const request = await http.adapter.fromRequest(req, {
    maxBodyBytes: 10 * 1024 * 1024,
  });
  ```

- The rate limiter's `trustProxy` defaults to `false`, so it keys on the
  connection's peer and ignores `X-Forwarded-For` and `X-Real-IP`; it was
  `true`. `check(req, pathname, remote)` and `getClientIp` take the peer
  address, and with `trustProxy: true` the headers count only when that peer
  is in `trustedProxies` (default `127.0.0.1` and `::1`). Behind a reverse
  proxy, every client otherwise shares one bucket:

  ```typescript
  const limiter = http.middlewares.rateLimiter.createRateLimiter({
    trustProxy: true,
    trustedProxies: ["10.0.0.5"],
  });
  // in the handler, with info from runtime.http.serve
  const limited = limiter.check(req, pathname, info.remoteAddr);
  ```

#### @eserstack/httpclient

- `request()` and `requestStream()` use `fetch` like the other methods instead
  of switching to the Go client when `@eserstack/ajan` loads. Pass
  `transport: "native"` in `HttpClientConfig` to use the Go client; passing it
  together with `fetchFn` throws `TypeError`.
- `GoHttpClientOptions`: `timeout` is `timeoutMs`, and `retries` is replaced by
  `retryEnabled` and `maxAttempts`; the old fields never reached Go.
  `createGoHttpClient` defaults `timeoutMs` to 30000 and throws `RangeError` for
  a value that is not positive. `GoHttpRequest.timeout` is removed. Before:
  `{ timeout: 5000, retries: 3 }`. After:
  `{ timeoutMs: 5000, retryEnabled: true, maxAttempts: 3 }`.
- `createH3FetchFn()` takes no arguments and `H3FetchOptions` is removed;
  `certHashes` never pinned anything. Pin with WebTransport
  `serverCertificateHashes`, or pass a `fetchFn` that checks the certificate.
- A request whose body is a `ReadableStream` is not retried. Buffer the body
  yourself if you need retries.
- With the native library, a request's `signal` rejects it with the signal's
  reason (an `AbortError`), as fetch does; on the WASM fallback the rejection
  used to be a `GoHttpError` with the message "request aborted". Check
  `error.name === "AbortError"` instead of the message.
- The retry policy (attempts, backoff, jitter, a 429's `Retry-After`) runs in
  Go, so every request needs `@eserstack/ajan`, on the default `fetch`
  transport too. When neither the native library nor its WASM build loads, a
  request rejects with an `HttpClientError` before anything is sent, with the
  bridge's load error as `cause`, and the Result methods return it as a `Fail`.
  Keep the optional platform and WASM packages of `@eserstack/ajan` installed
  and leave `ESER_AJAN` unset.
- A `RetryConfig` value outside its types, such as `retry: true`,
  `jitter: "yes"` or a string delay, rejects the request with an
  `HttpClientError` naming the field; it used to be coerced, and `retry: true`
  meant the defaults. Omit `retry` or pass `retry: {}` for the defaults. A
  field set to `undefined` or `null` now takes its default.

#### @eserstack/formats

- `serialize()` with a value that is not an array writes one document instead of
  a one-item list: JSON `{"a":1}\n` instead of `[{"a":1}\n]\n`, and YAML a
  mapping instead of a sequence. Pass an array to get a list:
  `formats.serialize([value], "json")`.
- Pretty JSON arrays match `JSON.stringify(items, null, indent)`, with items
  indented and no blank line before `]`. Through the native library, YAML now
  indents 2 spaces, TOML whole numbers are integers, and `<`, `>` and `&` are no
  longer escaped, as in the TypeScript formats. Update golden files that compare
  exact text.
- Format writers get `_inArray: false` in `writeStart`, `writeItem` and
  `writeEnd` when the value is a whole document, and `streamLayers.writerLayer`
  passes `_inArray: true` and `_isFirst` on every call. A custom format that
  read `_inArray` treats `false` as a whole document.
- The CSV writer formats the header like any row: a header that holds the
  delimiter, a quote or a line break is quoted, and the header line ends with
  `\r\n` like the rows. TOML ignores `pretty`, so keys are no longer aligned.
  Update golden files that compare exact text.
- The CSV reader (`csvFormat.createReader()`, `deserialize` of CSV and
  `streamLayers.readerLayer("csv")`) runs in Go and needs `@eserstack/ajan`:
  without the native library or its WASM build it throws the bridge's load
  error. Keep the optional packages of `@eserstack/ajan` installed. The `cause`
  of its `DeserializationError` is a plain `Error` with the message, where it
  was a `CsvParseError` with a `record` field or a `TypeError`; read the
  message instead. A lone surrogate in the text becomes U+FFFD.
- When `@eserstack/ajan` loads, `deserialize` of CSV lists the keys of each
  item in header order instead of sorted, trims the header names and skips
  whitespace-only lines, as the TypeScript reader did.

#### @eserstack/bundler

- The deno-bundler backend is removed: `createDenoBundlerBackend`,
  `DenoBundlerBackend`, `DenoBundlerBackendOptions` and the
  `./backends/deno-bundler` export. `BundlerBackend` is only `"rolldown"`:

  ```typescript
  // Before
  import { createDenoBundlerBackend } from "@eserstack/bundler/backends/deno-bundler";
  // After
  import * as rolldown from "@eserstack/bundler/backends/rolldown";

  const backend = rolldown.createRolldownBackend();
  ```

- `getBuildId()` no longer reads `DENO_DEPLOYMENT_ID`. It hashes `GITHUB_SHA`,
  or a random id when that is unset; call `setBuildId()` to keep a fixed id.

#### @eserstack/fp, @eserstack/events, @eserstack/di

- The default exports are removed: every `@eserstack/fp` module, and `events`
  and `di` from their packages. Use namespace imports:

  ```typescript
  // Before
  import curry from "@eserstack/fp/curry";
  import events from "@eserstack/events";
  import di from "@eserstack/di";
  // After
  import * as fp from "@eserstack/fp";
  import * as events from "@eserstack/events";
  import * as di from "@eserstack/di";

  fp.curry(fn);
  events.events;
  di.di;
  ```

#### @eserstack/config

- dotenv `load()`, `configure()` and `parseEnvFromFile()` read values as written
  instead of running `decodeURIComponent` over them, and a lone `%` no longer
  throws. Before: `NAME=hello%20world`. After: `NAME="hello world"`.
- dotenv `load()` takes the environment name from the value of the first set,
  non-empty variable in `envVars` (`ENV`, `APP_ENV`, `NODE_ENV` by default) and
  honours `options.envVars`. It used to use the variable's name, so
  `ENV=production` loaded `.env.ENV`. Rename such a file after the value:
  `.env.ENV` becomes `.env.production`.
- `DENO_ENV` is no longer in the default `envVars`. Set `ENV`, `APP_ENV` or
  `NODE_ENV` instead, or pass `envVars: ["DENO_ENV"]` to `load()`.
- The dotenv parser expands a reference to an unset name with no default to
  `""`; it wrote `undefined` before. Expansion stops after 10 passes. Give such
  references a default: `URL=${HOST:-localhost}`.
- The `.env` loader and parser (`load()`, `configure()`, `parseEnvFromFile()`,
  `parseEnvString()`) and the file loader of `@eserstack/config/file`
  (`locate()`, `getFileFormat()`, `parse()`, `load()`) run in Go and need
  `@eserstack/ajan`. Without the native library or its WASM build, the
  synchronous `parseEnvString()` and `getFileFormat()` throw and the others
  reject with the bridge's load error; on the WASM build they read files only
  under the working directory. Keep the optional packages of `@eserstack/ajan`
  installed.
- file `parse()` and `load()` word JSON and JSONC syntax errors as Go does, with
  the line and byte column. Before:
  `Cannot parse JSONC: CommaExpected at line 3, column 3`. After:
  `syntax error: line 3, column 3: invalid character '"' after object value (expecting ',' or '}')`.
  The error is still a `ConfigParseError` with a `SyntaxError` cause; match on
  the class, not the text.
- A `__proto__` key in a JSONC file is an own property of the parsed object, as
  `JSON.parse` makes it; it used to replace the object's prototype. Read the
  nested values from the `__proto__` property instead of through the
  prototype chain.
- A `.env` read that fails for a reason other than a missing file, the size
  limit or a permission (a directory named `.env`, for example) rejects with a
  plain `Error` carrying Go's message instead of Node's system error. Check the
  message, not `error.code`.

#### @eserstack/cs

- `sync()` no longer writes a console warning for a key the environment lacks,
  and no longer goes through the Go `EserAjanCsSync` path. Pass `onMissingKey`
  to be told:

  ```typescript
  import * as cs from "@eserstack/cs";

  const command = await cs.sync({
    resource: { type: "configmap", name: "app-config" },
    onMissingKey: (key) => console.warn(`${key} is not set; left out`), // After
  });
  ```

- `eser cs` (Go `csfx` and the TypeScript package) reads the environment name
  from `ENV`, `APP_ENV` and `NODE_ENV` only; `DENO_ENV` is ignored. Set one of
  the three.

#### @eserstack/collector

- `writeManifestToString`, `buildManifest` and `buildManifestFile` no longer
  format their output; 4.5.2 ran `deno fmt` when the native library was not
  loaded. Run your formatter on the written manifest if you compare it as
  text.
- With the native library loaded, these functions used to write another
  format: unprefixed, unsorted imports and a `manifest` of
  `{ path, identifier, exports }` objects ending in `as const`. They now always
  write the format the README describes: `$$`-prefixed imports and a
  `manifest.exports` array that refers to each export's value, both sorted in
  natural order. `specifierToIdentifier` gives the same names on every path:
  the native path used to drop a leading underscore (`_middleware` gave
  `middleware`) and keep non-ASCII letters (`café` gave `café`, now `caf_`).
  Regenerate manifests written with the native library loaded.
- `writeManifestToString`, `buildManifest`, `buildManifestFile` and
  `specifierToIdentifier` run in Go and need `@eserstack/ajan`: without the
  native library or its WASM build they throw the bridge's load error, where
  they used to fall back to TypeScript. `walkFiles` and `collectExports` work
  without it. Keep the optional packages of `@eserstack/ajan` installed.
- The sort no longer depends on the host locale: ASCII text sorts in the root
  order of `Intl.Collator` with `numeric: true`, and non-ASCII characters
  after ASCII by code point. Paths follow the posix rules on Windows too, so a
  hand-built collection with `\` in a path can give another specifier or
  identifier.

#### @eserstack/cache

- The XDG functions (`getXdgCacheHome`, `getXdgDataHome`, `getXdgConfigHome`,
  `getAppCacheDir`, `getVersionedCachePath`) and every `CacheManager` method
  run in Go and need `@eserstack/ajan`; 4.5.2 ran the path functions,
  `exists()` and `ensureDir()` in TypeScript. The synchronous ones load the
  bridge on first use. Without the native library or its WASM build they
  throw, and the async methods reject, with the bridge's load error. Keep the
  optional packages of `@eserstack/ajan` installed.
- An app without a name throws `app.name is required` from `getAppCacheDir`,
  `getVersionedCachePath` and the manager's `getCacheDir()` and
  `getVersionedPath()`, as the other manager methods already did; these used
  to join the empty name. Give the app a name.

#### @eserstack/crypto

- When neither the native library nor its WASM build loads, `computeHash`,
  `computeStringHash` and `computeCombinedHash` reject with the bridge's load
  error: its message is `eser-ajan native library unavailable:` followed by
  the reason, where it was `native library unavailable`, and the load failure
  is its `cause`. Match the message with `includes()`, or read `cause`.

#### @eserstack/logging

- `configure()` no longer loads `@eserstack/ajan` and no longer rejects when
  the bridge cannot load; records then go to the console fallback on stderr,
  with one warning. Code that skipped logging setup after that rejection can
  call `configure()` unconditionally.
- `log()` and the level methods write the record before they return their
  promise, so the record is written even when you do not await the call. The
  first record, and the first `getEffectiveConfig()` resolution after
  `configure()`, load the bridge synchronously on the calling thread (the
  `@eserstack/ajan` README gives the timings); 4.5.2 loaded it asynchronously.
  To keep that load off a request path, call `await ensureLib()` from
  `@eserstack/ajan/ffi/client` at startup.
- Records reach the sinks and filters that `configure()` sets; 4.5.2 never
  called them, so `getRecordCollectorSink()` collected nothing and
  `getOutputSink()` wrote nothing. A record of a category with sinks now goes
  to those sinks only, after its filters, and no longer to the Go backend or
  the console fallback on stderr; a category without sinks still writes there.
  `laroux build`, `laroux dev` and `laroux serve` print their log lines through
  their `getOutputSink` on stdout instead of Go's JSON lines on stderr. If you
  read those records from stderr, configure no sinks for the category, or add
  a sink that writes where you read them.
- `parentSinks: "override"` on a logger config with sinks now means the
  category takes no sinks or filters from the configs of its ancestors, as the
  laroux browser shim already did. It used to drop the sinks of the more
  specific configs instead, and did nothing on the most specific one. Move
  `override` to the most specific config whose ancestors' sinks you want to
  leave out. `logfx.ResolveCategoryConfig` answers the same.

#### @eserstack/ajan

- `@eserstack/ajan/wasm` probes files with
  `process.getBuiltinModule("node:fs")`, as `ffi/resolve.ts` does. Where that
  is missing (browsers), `loadEserAjanWasm()` without `wasmPath` throws "Could
  not find eser-ajan WASM module". Pass `wasmPath`.
- The bridge loads the native library through `node:ffi` and no longer depends
  on `koffi` (see Runtime, toolchain and distribution above).
- The changes to the native library's exports are listed under Native bridge
  below.
- `FFILibrary` has no `symbols` member. Run a bridge function by its name with
  `lib.call()`, and a stream with `lib.stream()`; both answer the parsed JSON,
  and `lib.handshake` holds what the library reported at load. An unknown name
  throws `UnknownFunctionError`:

  ```typescript
  // Before
  const reply = JSON.parse(lib.symbols.EserAjanShellExec(JSON.stringify(req)));
  // After
  const reply = await lib.call("shellExec", req);
  ```

- `LoadOptions.backends`, `detectRuntime()`, `selectBackend()` and the
  `FFIBackend` and `RuntimeId` types are removed from `.` and `./ffi`; Node is
  the only runtime. `LoadOptions` takes `native`, `wasm` and `poolSize`.
- `@eserstack/ajan/wasm` has no command mode: `LoadWasmOptions.mode` is
  removed and `isWasmAvailable()` takes no argument. The
  `@eserstack/ajan-wasm` package ships one module, `eser-ajan.wasm`, and the
  loader refuses a module of another ABI version, such as a 4.5.x one passed
  as `wasmPath`. The WASM build serves the wasi profile only, and the names
  outside it throw `UnsupportedInWasmError`; they need the native library.
- The blocking names of the binding table run in worker threads on the native
  library and answer promises: `lib.call()` of a blocking call (the AI
  generation and batch calls, `httpRequest`, `shellExec`, the kit and posts
  network calls, `workflowRun`), the `aiTextStream` open, and every `read()` of
  `aiTextStream`, `httpRequestStream`, `shellExecStream`, `shellPtyStream` and
  `shellTuiKeypressStream`. Await them. Before:
  `const reply = lib.call("shellExec", req)`. After:
  `const reply = await lib.call("shellExec", req)`.
- `FFILibrary` has a new member, `workers()`, which reports the worker counts.
  An object that implements the interface by hand needs it; the fake library
  of `@eserstack/ajan/ffi/fake` has it.
- Under the permission model, the workers need `--allow-worker`; without it
  the blocking names run on the calling thread, as before.

#### Go: pkg/ajan/httpfx

- `httpfx.NewRouter(path string)` is `NewRouter(logger *logfx.Logger)` and
  panics on a nil logger. `Router.GetPath` and `Router.Group` are removed; a
  prefix passed to `NewRouter` was never applied. Write the full path in every
  pattern:

  ```go
  // Before
  router := httpfx.NewRouter("/api")
  router.Route("GET /users", listUsers)
  // After
  router := httpfx.NewRouter(logger)
  router.Route("GET /api/users", listUsers)
  ```

- The router logs a result's error when it writes the result, as
  `httpfx router: request error` (scope `httpfx_router`, the router's logfx
  logger, with pattern, status, error and trace id), at WARN below status 500
  and ERROR from 500. It replaces `request error` (scope `httpfx_results`, the
  slog default logger, always ERROR) and `Failed to encode JSON response`. A
  failed body write is `httpfx router: response body not delivered` instead of
  `Failed to write HTTP response body`. Update log queries and alerts that match
  the old message, scope or level.
- `WithSanitizedError` no longer logs when it is called. Code that calls
  handlers and writes their `Result` itself, outside the router, logs the error:
  `if err := result.Unwrap(); err != nil { logger.ErrorContext(ctx, "request failed", "error", err) }`.
- A `Result` built with `WithSanitizedError`, or from a failed JSON encoding,
  carries the error, so `result.Error()` and `String()` include the internal
  text and `errors.Is(result, err)` matches. Never send `result.Error()` to a
  client; send `result.Body()`.
- `Router.RouteRaw` runs the raw handler as the last step of the middleware
  chain. A middleware that returns a `Result` without calling `Next` now stops
  the raw handler, and code after `Next` runs after it returns. Let the request
  through explicitly in middlewares whose rejection used to be ignored on raw
  routes.
- `profiling.RegisterHTTPRoutes` returns an error and reads the token from
  `httpfx.Config.ProfilingToken` (conf key `profiling_token`) instead of
  `PPROF_TOKEN`; `?token=` is no longer accepted. With profiling on and no
  token, nothing is mounted and `ErrProfilingTokenNotSet` is returned:

  ```go
  // Before: PPROF_TOKEN in the environment
  profiling.RegisterHTTPRoutes(router, config)
  // After: config.ProfilingToken loaded from profiling_token
  if err := profiling.RegisterHTTPRoutes(router, config); err != nil {
  	return err
  }
  // Clients send: Authorization: Bearer your_profiling_token
  ```

- `HTTPService.Start` falls back to a standard listener only when socket options
  cannot be set, and its listen error reads
  `HTTP service net listen error on "<addr>": ...`
  (`errors.Is(err, ErrHTTPServiceNetListenError)` still matches). `HTTP3Service`
  closes every connection at shutdown instead of draining in-flight requests.
  Match errors with `errors.Is`, not the text.
- `Config.SkipAuthPaths` now defaults to `/health,/metrics,/docs,/openapi.json`
  (see configfx below). Set `skip_auth_paths` explicitly, an empty value for an
  empty list, if a service must not skip auth on those paths.

#### Go: pkg/ajan/httpfx/middlewares

- `AuthMiddleware(jwtSecret)` is
  `AuthMiddleware(logger, jwtSecret, options...)`. It requires an `exp` claim,
  accepts only HS256 by default, rejects every request when the secret is empty,
  and answers 401 with `Invalid token` or `Token is expired` instead of
  `Invalid or expired token`:

  ```go
  // Before
  router.Use(middlewares.AuthMiddleware(cfg.JWTSecret))
  // After
  router.Use(middlewares.AuthMiddleware(
  	logger,
  	cfg.JWTSecret,
  	middlewares.WithAuthIssuer(cfg.AuthIssuer),
  	middlewares.WithAuthAudience(cfg.AuthAudience),
  	middlewares.WithAuthSigningMethod(jwt.SigningMethodHS512), // only for HS512 tokens
  ))
  ```

- `ResolveAddressMiddleware(options...)` is
  `ResolveAddressMiddleware(logger, options...)`, and its 500 body is
  `Internal Server Error` instead of the error text. Pass the service's logger
  first.
- `SecurityHeadersMiddleware` sends HSTS only on TLS requests, or when a proxy
  listed through `WithSecurityHeadersTrustedProxies` sends
  `X-Forwarded-Proto: https`. It adds
  `Referrer-Policy: strict-origin-when-cross-origin` and a `Permissions-Policy`
  that turns off camera, microphone, geolocation, display-capture, payment, usb
  and motion sensors. Pass `WithSecurityHeadersTrustedProxies(proxies)` behind a
  TLS proxy, and `WithPermissionsPolicy(...)` or `WithReferrerPolicy(...)` to
  change the policies (an empty string omits the header).
- `RateLimitMiddleware` changes:
  - loopback keys (127.0.0.1, ::1, localhost) are no longer exempt; local
    benchmarks pass `WithRateLimiterSkipLoopback()`;
  - the default key and `WithRateLimiterIPKeyFunc` group IPv6 clients by their
    /64 prefix, and an IPv4 address mapped into IPv6 counts as its IPv4 form;
    pass `WithRateLimiterIPv6Prefix(128)` to count each IPv6 address on its own;
  - a handler holds at most 100,000 keys, evicting expired windows first, then
    the oldest key, whose count restarts; pass `WithRateLimiterMaxKeys(n)` for
    another bound;
  - it panics at construction when `WithRateLimiterWindowSize` is not positive,
    `WithRateLimiterMaxKeys` is below 1, or `WithRateLimiterIPv6Prefix` is
    outside 1 to 128.

  ```go
  // After: the 4.x counting, one key per IPv6 address
  router.Use(middlewares.RateLimitMiddleware(
  	middlewares.WithRateLimiterIPv6Prefix(128),
  ))
  ```

- `PinAuthMiddleware` ignores `?token=` except on a WebTransport extended
  CONNECT on a `RouteRaw` route, and its 401 on raw routes is the plain-text
  body `unauthorized` instead of `{"error":"unauthorized"}`. REST clients send
  `Authorization: Bearer your_token`.

#### Go: pkg/ajan/noskillsserverfx and noskills-server

- `WorkerHandle` methods take a context first: `PushMessage`,
  `PermissionResponse`, `SendMux`, `SetMode` and `StopTask`. Nothing is sent
  once the context has ended. Implementations add the parameter, and callers
  pass their request context:

  ```go
  // Before
  err := worker.SetMode("plan")
  // After
  err := worker.SetMode(ctx, "plan")
  ```

- `PushDispatcher.MaybeTrigger(entry, evt)` is `MaybeTrigger(ctx, entry, evt)`.
- `CheckForUpdateAsync()` is removed. Run
  `CheckForUpdate(ctx context.Context, out io.Writer) error` in your own
  goroutine; its errors wrap `ErrUpdateCheck`:

  ```go
  process.StartGoroutine("update-check", func(ctx context.Context) error {
  	if err := noskillsserverfx.CheckForUpdate(ctx, os.Stdout); err != nil && ctx.Err() == nil {
  		logger.WarnContext(ctx, "update check failed", "err", err)
  	}
  	return nil
  })
  ```

- Sessions exist only between `Server.Start` and shutdown:
  `SessionManager.GetOrCreate` fails before `Start` and once shutdown has begun.
  Start the server before attaching.
- A WebTransport attach refused for its `Origin` answers 403 instead of 400.
  Clients that matched on 400 also handle 403.
- Every `/attach` write has a 30 s deadline. A client that does not take a write
  in time is disconnected with WebTransport close code 1 and the reason
  `client stopped reading`; clients reconnect with `?after=<last seq>` as after
  any disconnect.
- A malformed `push/subscriptions.json`, or an unreadable or incomplete
  `push/vapid.json`, disables push with a startup warning instead of being
  reset. Fix the JSON or remove the file; removing `vapid.json` makes every
  browser subscribe again.
- `noskills-server start` exits with status 1 when the daemon cannot start (port
  in use, TLS setup failure) instead of waiting for a signal, and no longer asks
  the timing question or reads `telemetry.json`, which you can delete.
- noskills-server runs mux sessions (`?kind=mux`) in its own process on
  `pkg/ajan/muxfx`, so it needs no Deno, Bun or Node, and it no longer reads
  `NOSKILLS_MUX_WORKER_PATH` or `NOSKILLS_WORKER_RUNTIME`. Remove both from your
  shell profile, launchd plist or systemd unit; `mux-worker.ts` no longer has to
  sit beside the binary. Clients speak the same protocol as before. The
  `runtime/` directory in the data directory held the worker's sockets and is
  unused, so you can delete it, and `noskills-server doctor` no longer reports a
  worker runtime or the runtime directory:

  ```bash
  # Before
  NOSKILLS_MUX_WORKER_PATH="$PWD/pkg/@eserstack/noskills-server-worker/mux-worker.ts" \
  NOSKILLS_WORKER_RUNTIME=bun \
  noskills-server start
  # After
  noskills-server start
  ```

- `SpawnWorker` has no `workerPath` parameter. `ErrWorkerRuntimeMissing`,
  `ErrWorkerStalled` and `NSErrors.WorkerRuntimeMissing` (code `503.NS03`) are
  removed. A mux worker's sends fail with `ErrMuxWorkerClosed` once its session
  has ended, and `SendMux` fails with `ErrMuxFrameNotObject` for a frame that is
  not a JSON object:

  ```go
  // Before
  worker, err := noskillsserverfx.SpawnWorker(ctx, sid, root, dataDir, "", kind, logger)
  // After
  worker, err := noskillsserverfx.SpawnWorker(ctx, sid, root, dataDir, kind, logger)
  ```

- `POST /api/projects` with a `path` registers only a directory in the workspace
  root, the home directory by default, with symlinks resolved; any other path
  answers 400, where it used to be registered. Projects already in
  `daemon.json` stay registered. Start the daemon with a root that holds your
  projects, or set `ServerConfig.WorkspaceRoot` when you embed it:

  ```bash
  # Before
  noskills-server start
  # After, for projects under /srv/code
  noskills-server start --workspace-root /srv/code
  ```

#### Go: pkg/ajan/noskillsfx

- `BuildBehavioral(state, maxIterations, allowGit, concerns, hints)` is
  `BuildBehavioral(state, allowGit, activeConcerns, hints, commandPrefix)`, and
  `BehavioralBlock.Urgency` is removed; `Compile` sets
  `NextOutput.RestartRecommended` instead:

  ```go
  // Before
  block := noskillsfx.BuildBehavioral(state, 15, allowGit, concerns, hints)
  // After: an empty prefix falls back to noskillsfx.DefaultCommandPrefix
  block := noskillsfx.BuildBehavioral(state, allowGit, concerns, hints, manifest.Command)
  ```

- `NextOutput.CurrentQuestion` and `DiscoveryOutput.CurrentQuestion` are
  removed. In DISCOVERY, `Compile` returns the unanswered base questions with
  the ask-together instruction and the JSON template in `OnComplete`, then the
  pending follow-ups one at a time in the new `PendingFollowUps` field. Read
  `Questions` instead of the index.
- `ConcernDefinition.Reminders` is `[]ConcernReminder{Text, Scope}` instead of
  `[]string`. Read `.Text` and `.Scope`; concern JSON with plain strings still
  loads. `LoadConcerns` returns an error wrapping `ErrInvalidScope` for an
  unknown or malformed scope, or `ErrInvalidReminder` for a reminder object
  without text.
- `SplitRemindersByTier(concerns)` takes the classification:
  `SplitRemindersByTier(concerns, state.Classification)` (nil when there is
  none). `Compile` in EXECUTING puts only unscoped reminders in
  `Context.ConcernReminders` and sets `Behavioral.Tier2Summary`, as the
  TypeScript compiler does; it used to include scoped reminders that matched the
  classification. The FFI `nextNoskillsStep` and noskills-server return this
  output.
- `WriteManifest` writes the noskills keys under a `noskills:` section of
  `.eser/manifest.yml`, the layout the TypeScript CLI uses. `ReadManifest` reads
  the section and falls back to the old top-level keys. Code that reads the file
  directly reads `noskills:` instead of the top level.

#### Go: pkg/ajan/acpfx, pkg/ajan/webtransport and pkg/ajan/api

- acpfx: `Client.Close` also closes every `Session` it opened. The claude-code
  shim ends a turn whose CLI result has `stop_reason` `refusal` with
  `stopReason` `refusal` instead of `end_turn`; ACP clients handle `refusal`,
  which the ACP spec defines.
- webtransport: `NewClient(opts...)` returns `(*Client, error)`, `Option` is
  `func(*Client) error`, `WithMaxIdleStreams` and `Config.MaxIdleStreams` are
  removed, and an invalid option (a negative `DialTimeout`, a cert hash that is
  not 32 bytes, TLS `MaxVersion` below 1.3) returns an error wrapping
  `ErrInvalidOption`. `Client.Close` ends in-flight dials, and later `Connect`
  calls return `ErrClientClosed`. Dial errors name only `scheme://host/path`:

  ```go
  // Before
  client := webtransport.NewClient(webtransport.WithMaxIdleStreams(8))
  // After
  client, err := webtransport.NewClient()
  if err != nil {
  	return err
  }
  ```

- api/adapters/appcontext registers its info route as `GET /{$}`: only `/`
  answers 200 with `<app> is running`, and any other unknown path gets 404.
  `New` returns the listen error when the HTTP server cannot listen. Point
  health probes at `/` or the healthcheck module's route, and register an
  explicit route for every path the service serves.

#### Go: pkg/ajan/aifx

- Anthropic thinking blocks arrive as `ContentBlockThinking` with
  `ContentBlock.Thinking` (`Text`, `Signature`, `RedactedData`) instead of
  `ContentBlockText`, so `GenerateTextResult.Text()` no longer includes
  reasoning. `StreamEventThinking` is a new stream event type. Read reasoning
  from blocks with `Type == ContentBlockThinking`, and handle or ignore
  `StreamEventThinking` in custom stream consumers.
- Stop reasons follow the TypeScript changes in `@eserstack/ai` above: refusals
  from every provider and ACP are `StopReasonRefusal`, Gemini and Vertex AI tool
  calls end with tool use, and a missing OpenAI `finish_reason` is `end_turn`.
  Check `StopReasonRefusal` before you use the text.
- `GenerateTextOptions` has an `Effort` field, so unkeyed struct literals no
  longer compile. Use keyed fields, and leave `Effort` unset to keep the old
  behavior.
- A `json_schema` `ResponseFormat` with a missing, null or non-object schema
  fails before sending with an error wrapping `ErrBadRequest` and
  `ErrInvalidResponseSchema`. Anthropic sends the schema as
  `output_config.format`, so a schema outside Claude's subset gets a 400. Gemini
  and Vertex AI `json_object` sends only the JSON MIME type and ignores
  `JSONSchema`. Set `JSONSchema` to a JSON Schema object, and use `json_schema`
  when the reply must follow it.
- A `ToolDefinition` whose `Parameters` are not valid JSON fails the request
  with `ErrBadRequest` on anthropic, gemini and vertexai, instead of sending the
  tool without a schema.
- `ACPModel.GetCapabilities` no longer declares `tool_calling` for the kiro and
  opencode backends, and claude-code declares `tool_calling` and
  `structured_output`; Anthropic models declare `structured_output` and
  `reasoning`. `GetByCapability(tool_calling)` returns no kiro or opencode ACP
  model; use claude-code or an API provider for tool calls.
- `ParseJsonlStream` emits an error event on a read failure, including a line
  over 1 MiB, instead of ending silently. A non-streaming Ollama response over
  16 MiB and an OpenAI batch output file over 512 MiB fail with an error
  wrapping `lib.ErrReadLimitExceeded`. Use `StreamText` for very long Ollama
  replies, and split such batches.
- A Gemini or Vertex AI request with `MaxTokens` over 2147483647 fails with
  an error wrapping `ErrBadRequest`; the int32 `maxOutputTokens` field used to
  wrap it to another value. Pass a limit the model accepts.

#### Go: pkg/ajan/kitfx, workflowfx and postsfx

- kitfx: `FetchRegistry`, `FetchRegistryFromRepo`, `FetchRecipeFile`,
  `FetchRecipeFolder`, `ApplyRecipe`, `ApplyRecipeChain` and
  `InstallDependencies` take a context first:

  ```go
  // Before
  result, err := kitfx.ApplyRecipe(recipe, opts)
  // After
  result, err := kitfx.ApplyRecipe(ctx, recipe, opts)
  ```

- kitfx: registry and GitHub requests time out after 30 s, and a response body
  over 4 MiB is an error wrapping `lib.ErrReadLimitExceeded`. Each install or
  post-install command stops after 10 minutes (`DefaultCommandTimeout`) or when
  the context ends, and a negative `ApplyOptions.PostInstallTimeout` is an
  error. Set `PostInstallTimeout` to a longer positive duration for a recipe
  that needs more time.
- kitfx: `LoadRegistry` returns the path it read for a manifest on disk, a
  relative `Source` joined with `CWD`, instead of `Source` as given. Pass that
  path to `SourceBaseFor` for `ApplyOptions.SourceBase`, so a local manifest's
  files come from its own directory. Before:
  `opts.SourceBase = manifest.RegistryURL`. After:
  `opts.SourceBase = kitfx.SourceBaseFor(manifest, source)`.
- workflowfx `http-fetch` fails a step whose response body is over 10 MiB;
  download large files with the shell tool. The postsfx X and Bluesky clients
  fail on an API response over 8 MiB.

- workflowfx `RunOptions.Only` matches a shell step's `name` option as well as
  the tool name, and `RunByEvent` and `RunWorkflowWithConfig` return an error
  wrapping `ErrNoStepSelected` when it selects no step. Pass a tool name or a
  shell step's name.

#### Go: pkg/ajan/configfx

- `Load` returns errors instead of panicking or skipping: a conf-tagged field it
  cannot set (unexported, or behind a nil embedded struct pointer) wraps
  `ErrUnsettableConfigField`; a target that is not a non-nil pointer, or a map
  whose struct value embeds a non-struct type, returns `ErrNotStruct`; a field
  type it cannot parse (`complex128`, `[][]int`, interfaces with methods), or a
  map with non-string keys, returns `ErrUnsupportedConfigType`. Export the field
  or remove its `conf` tag, allocate embedded struct pointers before `Load`, and
  change unsupported field types.
- Slice fields load their `default` tag and a comma-separated value at their
  key, and the value at the key wins over indexed keys (`PATHS__0`). An index at
  or above `MaxIndexedSliceLength` (10000) returns `ErrInvalidConfigValue`. Use
  indices 0 to 9999.
- Map values of every supported type are parsed (`map[string]any` gets the
  string, where it got nil, and `map[string]int` its numbers), and structs that
  implement `encoding.TextUnmarshaler`, such as `time.Time`, load from one
  value. Pointer fields such as `Port *int` are set from a source or a default,
  and a pointer to a struct section is allocated when a key under it is set.
  Code that relied on them staying nil checks the loaded value.
- jsonparser keeps the written text of JSON numbers, so `1e3` or `10.0` no
  longer loads into an int field; write integers without a fraction or exponent.
  `null` removes the key and its children so the default applies (it used to set
  the string `<nil>`), and an empty array clears a slice default.
- The `.env` parser (`configfx/envparser`) reads the dialect of `@std/dotenv`,
  so a file loads to the same values in Go and TypeScript. Check `.env` files
  that relied on the old reading:
  - `${NAME}` and `$NAME` inside double quotes stay as written; only unquoted
    values expand. Move a value that needs expansion out of the quotes.
  - An escaped dollar keeps its backslash: `\$NAME` reads as `\$NAME`, and
    `\${NAME}` as a backslash followed by the value. Put a literal `$` in single
    quotes.
  - In double quotes, `\t` is a tab and `\"`, `\'`, `\\` drop the backslash;
    other pairs such as `\q` keep it.
  - `${NAME:-default}` uses the default when `NAME` is undefined (it read as
    `:-default}`), and a reference can name a key defined further down.
  - `KEY = value` is accepted, and `exported=1` keeps its name (it read as
    `ed`).

#### Go: pkg/ajan/connfx

- `OTLPConnection.GetLogExporter` returns `sdklog.Exporter` and
  `GetMetricExporter` returns `sdkmetric.Exporter` (from
  `go.opentelemetry.io/otel/sdk/log` and `sdk/metric`) instead of the OTLP/HTTP
  exporter types, because the `transport` property or
  `OTEL_EXPORTER_OTLP_PROTOCOL` can now pick gRPC. The same holds for
  `OTLPConnectionImpl`. Code that called a method only the HTTP exporter has
  asserts the type: `exp, ok := conn.GetLogExporter().(*otlploghttp.Exporter)`.
  A process that sets `OTEL_EXPORTER_OTLP_PROTOCOL` to anything other than
  `grpc` or `http/protobuf` now fails to create the connection.

#### Go: pkg/ajan/logfx, lib, processfx, types and i18nfx

- logfx: subscribers registered with `Handler.AddSubscriber`, including the OTLP
  export, get the attributes of `WithAttrs` and `WithGroup` flattened to dotted
  keys, and pretty and subscriber records under an open group carry `trace_id`
  and `span_id` under the group prefix. Before: `trace_id`. After:
  `http.trace_id` on a logger grouped as `http`.
- logfx: `Logger.EnableOTLP` and the `OTLPConnectionResource` and
  `OTLPLogExporter` interfaces moved to the `logfx/otlp` package, so that logfx
  links no OpenTelemetry SDK; `EnableTelemetry` takes the API providers
  directly. Use `otlp.ConnectionResource` and `otlp.LogExporter`:

  ```go
  // Before
  logger.EnableOTLP(resource)
  // After
  otlp.Enable(logger, resource)
  ```

- logfx: the `Logger.InnerPropagator` field is removed. `PropagatorExtract` and
  `PropagatorInject` keep working in native builds and always use W3C Trace
  Context and Baggage.
- lib: the network, crypto and SQL helpers moved to the new `lib/netlib`
  package: `SplitHostPort`,
  `DetectLocalNetwork`, `IsPrivateIP`, `ValidateExternalURL`,
  `CryptoGetRandomBytes`, `GenerateSelfSignedCert`, `NullString` and
  `ErrUnexpectedNullStringType`, with their error variables. Before:
  `lib.IsPrivateIP(ip)`. After:
  `netlib.IsPrivateIP(ip)`, importing `github.com/eser/stack/pkg/ajan/lib/netlib`.
- processfx: `Process.Wait` no longer closes `Process.Signal`. Select on
  `p.Ctx.Done()` instead of waiting for the channel to close, and do not close
  `p.Signal` yourself; that only stops signal handling.
- types: `MetricInt` `UnmarshalText` and `UnmarshalJSON` return an error
  wrapping `ErrMetricIntOutOfRange` for values outside int64, NaN and Inf.
- i18nfx: `IsRTL` and `Dir` use the script of the BCP 47 tag, so `he`, `fa`,
  `ur`, `ar-EG`, `dv` and `az-Arab` are right-to-left (only `ar` was).
  `Localizer.T` and `TWithData` return the default locale's text for a message
  the requested locale lacks, instead of the message ID. `NewLocalizer` error
  prefixes are `parse`, `read` and `load` instead of `parsing`, `reading` and
  `loading`; match with `errors.Is`.

#### Go: pkg/ajan/formatfx and csfx

- JSON layout: `WriteStart` with `Pretty` returns `[` instead of `[\n`, list
  entries from `WriteItem` no longer end with `\n`, and pretty entries start
  with `\n` and are indented one level, so `WriteStart` + `WriteItem`... +
  `WriteEnd` gives the `JSON.stringify` layout. A nil `*FormatOptions` is a list
  entry that is not first, so it gets a leading `,`. Write one value as a
  document with `Document: true`:

  ```go
  // Before: a nil options value wrote the value and a newline
  out, err := format.WriteItem(value, nil)
  // After
  out, err := format.WriteItem(value, &formatfx.FormatOptions{Document: true})
  ```

- YAML `WriteItem` applies `FormatOptions.Indent`, 2 spaces by default instead
  of 4; pass `Indent: 4` to keep the old width. TOML writes whole-number float64
  values within ±2^53 as integers, so a reader gets int64, and no longer indents
  nested tables. JSON and JSONL no longer escape `<`, `>` and `&`. With
  `Document: true`, YAML writes the value itself and TOML adds no `+++` line.
- `csfx.Generate` (`eser cs generate`) writes JSON as `[\n  {...}\n]\n` instead
  of `[\n{...}\n\n]\n`, and YAML with 2-space indentation. Update golden files
  that compare exact text.
- The JSON, JSONL, YAML and TOML readers refuse a document nested more than
  `MaxNestingDepth` (1000) levels deep with an error wrapping
  `ErrNestingTooDeep`, before they decode it. Flatten the document.
- The CSV reader (`CreateReader` of `csv`) reads with `ReadCSV` instead of
  `encoding/csv`, as `@eserstack/formats` reads CSV: its items are `CSVRow`
  values, which keep the header order, instead of `map[string]string`; header
  names are trimmed, a `__proto__` header is dropped, whitespace-only lines are
  skipped, and the errors carry the TypeScript reader's messages. Read a field
  with `Get`:

  ```go
  // Before
  value := item.(map[string]string)["name"]
  // After
  value, ok := item.(formatfx.CSVRow).Get("name")
  ```

- `FormatOptions.Delimiter` is a `*string` instead of a `rune`, nil for a
  comma, so the CSV reader takes the delimiters `ReadCSV` takes, several
  characters included, and refuses an empty one. The CSV writer refuses an
  empty delimiter, one holding a quote, CR or LF, or one of more than one
  character, with an error wrapping `ErrSerialization` (and
  `ErrCSVWriteDelimiter` for the length):

  ```go
  // Before
  opts := &formatfx.FormatOptions{Delimiter: ';'}
  // After
  opts := &formatfx.FormatOptions{Delimiter: new(";")}
  ```

#### Go: pkg/ajan/cachefx and collectorfx

- cachefx: `XdgCacheHome`, `XdgDataHome` and `XdgConfigHome` read
  `XDG_CACHE_HOME`, `XDG_DATA_HOME` and `XDG_CONFIG_HOME` on Linux and the
  BSDs only, as their doc comments said; on macOS and Windows they ignore
  them. Set `Options.BaseDir` to pick the cache directory there.
- cachefx: `Manager.Exists`, `EnsureDir` and `Remove` resolve a relative path
  against the cache directory (`Manager.Resolve`) instead of the working
  directory, and `Exists` reports false for a path it cannot stat, such as one
  behind a permission error. Pass an absolute path to keep the old target.
- collectorfx: `IsIdentifierStart` and `IsIdentifierChar` are removed.
  `SpecifierToIdentifier` and `GenerateManifestSource` give what
  `@eserstack/collector` gives (see its entry above): `$$`-prefixed, sorted
  imports and a `manifest.exports` list of references instead of
  `{ path, identifier, exports }` objects, and `ManifestEntry.Exports` holds the
  names the manifest refers to, the names of the export values. Regenerate
  manifests written with collectorfx.

#### Go: pkg/ajan/codebasefx

- `DiscoverWorkspacePackages` returns an error wrapping `ErrNoWorkspaceMembers`
  instead of `nil, nil` when there are no members, and fails on a malformed
  member config. Declare members in the root `package.json` `workspaces`, or
  treat the sentinel as nothing to check:

  ```go
  packages, err := codebasefx.DiscoverWorkspacePackages(root)
  if errors.Is(err, codebasefx.ErrNoWorkspaceMembers) {
  	return nil // After: no members means nothing to check
  }
  ```

- `CheckModExports` (`validate-mod-exports`) reports root modules that no entry
  point reaches, instead of requiring `mod.ts` to re-export every root file.
- `CheckPackageConfigs`, its result types and the `validate-package-configs`
  tool are removed (see @eserstack/codebase). Delete the calls.
- `RunValidators` fails every validator for a file that exists but cannot be
  read, instead of validating it as empty. The registry tools return an error
  from `Run` for malformed `rules` (codebase-filenames) or a `maxKb` that is not
  a whole non-negative number (codebase-large-file, `RunSingleValidator`),
  instead of using defaults. Make the file readable or exclude it, and fix the
  option.

- `WalkSourceFiles` with `GitAware` returns an error wrapping
  `ErrGitUnavailable` when git cannot run (not on `PATH`, or the wasip1 build)
  instead of walking the filesystem, which listed gitignored files. Outside a
  git repository it still walks the filesystem. A caller that cannot run git
  lists the files itself and calls the new `WalkListedFiles`:

  ```go
  // paths: `git ls-files --cached --others --exclude-standard` run in root
  files, err := codebasefx.WalkListedFiles(codebasefx.WalkOptions{Root: root, GitAware: true}, paths)
  ```

- A walk root that is missing or cannot be read returns an error wrapping
  `ErrUnreadableWalkRoot` (also in `collectorfx`) instead of an empty result,
  so a validator run on a mistyped directory fails instead of checking 0
  files. Pass a directory that exists.
- `RegisterAllValidators` and `RunSingleValidator` moved to the new
  `codebasefx/validatortools` package, and `RunSingleValidator` takes
  `[]codebasefx.FileEntry`:

  ```go
  // Before
  codebasefx.RegisterAllValidators(registry)
  // After
  validatortools.RegisterAllValidators(registry)
  ```

- `WorkspacePackageConfig` has no `Imports` or `RawDeno` field: it reads
  `package.json` only. Read `RawPackage` instead.

#### Native bridge (github.com/eser/ajan, @eserstack/ajan)

- The native library exports six functions instead of one per bridge function
  (dispatcher ABI 3): `EserAjanVersion`, which answers a JSON handshake with the
  library version, the ABI version and the names the build serves;
  `EserAjanCall(name, request)`; `EserAjanStreamOpen(name, request)`,
  `EserAjanStreamRead(handle)` and `EserAjanStreamClose(handle)`; and
  `EserAjanFree`. Each answers an envelope
  (`{"ok": true, "result": "..."}` or `{"ok": false, "code": "...", "error": "..."}`).
  Every former `EserAjan<Name>` export is the call or stream name `<name>`, so
  `EserAjanShellExec` is the call `shellExec`; the entries below keep the old
  names. A host that loads the library itself calls through the dispatcher:

  ```c
  // Before
  char *reply = EserAjanShellExec(request);
  // After
  char *reply = EserAjanCall("shellExec", request);
  ```

  `@eserstack/ajan` checks the handshake right after loading and refuses a
  library of another ABI version, such as a 4.5.x one named by
  `ESER_AJAN_LIB_PATH`, with `AbiMismatchError`.

- The WASM build has no command mode (JSON over stdin and stdout) any more, and
  serves the wasi profile only: the names outside it, such as the shell, HTTP,
  AI, kit, posts and workflow names, answer `UNSUPPORTED_IN_WASM`.
- Every call whose JSON request nests more than 1000 levels deep fails with
  `nesting is too deep` before the bridge decodes it (see Go: pkg/ajan/formatfx
  and csfx).
- `EserAjanShellExec` stops a command after
  10 minutes when the request has no `timeout`, and rejects a zero or negative
  `timeout` before the command starts. Before: `{"timeout": "0s"}` meant no
  limit. After: omit `timeout` for the default, or send a positive Go duration
  such as `"30m"`.
- `EserAjanHttpRequest` returns the status and headers with an error and no body
  for a response over 32 MiB, and `EserAjanHttpRequestStream` reads error-status
  bodies under the same limit. Send `maxResponseBytes` in the request JSON, or
  use the stream variant.
- `EserAjanCodebaseValidateFiles` and its stream variant fail the request for
  malformed `validatorOptions` of `filenames` or `large-file`, and `large-file`
  applies `maxKb`; it was always 1024 KB.
- `EserAjanCodebaseCheckPackageConfigs` is removed with
  `validate-package-configs`.
- `EserAjanNoskillsInit` writes `command: npx eser@latest noskills`
  (`noskillsfx.DefaultCommandPrefix`) into a new manifest instead of `noskills`.
  Edit the manifest's `command` to keep a bare `noskills`.
- `EserAjanKitApplyRecipe` without `registryUrl` loads the nearest
  `.eser/recipes.json` at or above `cwd` only when the request has
  `"local": true`, and the eser/stack registry otherwise; it used to take the
  nearest local manifest whenever there was one, and fail without it. A
  relative `registryUrl` path resolves against the process's working directory.
  The registry is now checked against the registry/v1 rules. Its answer carries
  `depInfo` (`instructions` and `warnings`). Before:
  `{"recipeName": "lib", "cwd": "app"}`. After:
  `{"recipeName": "lib", "cwd": "app", "local": true}`.

- On the WASM fallback, a git-aware `EserAjanCodebaseWalkFiles`,
  `EserAjanCodebaseValidateFiles` or one of their streams fails unless the
  request carries `gitFiles`, the host's
  `git ls-files --cached --others --exclude-standard` listing for `dir`;
  `@eserstack/codebase` sends it. The WASM build cannot start git, and the walk
  used to list gitignored files instead.
- `EserAjanCacheRemove` resolves a relative `path` against the cache directory,
  as `EserAjanCacheExists` and `EserAjanCacheEnsureDir` do; it used to resolve
  it against the process's working directory. Send an absolute path to keep
  the old target.
- `EserAjanCollectorGenerateManifest`, `EserAjanCollectorSpecifierToIdentifier`
  and `EserAjanFormatDecode` of CSV answer what `@eserstack/collector` and
  `@eserstack/formats` answer (see Go: pkg/ajan/formatfx and csfx, and Go:
  pkg/ajan/cachefx and collectorfx). The `exports` of a manifest entry are the
  names the manifest refers to, the names of the export values.

#### Recipes

- `eser kit new library-pkg` produces a workspace package: a `package.json` with
  `"@eserstack/primitives": "workspace:*"`, no `deno.json`, the name
  `@eserstack/package-name`, and a `greet` that returns
  `primitives.results.Result<string, Error>`. Callers check the result:

  ```typescript
  // Before
  const message = greet("Ada");
  // After
  const result = greet("Ada");
  if (primitives.results.isOk(result)) console.log(result.value);
  ```

  The recipe is the template for a package inside the eser/stack workspace, so
  its test imports `@eserstack/test-kit`, the workspace's private test seam,
  which is not on npm. Outside the workspace, edit two files before you install.
  In `package.json`, set `@eserstack/primitives` to the npm range `^5.0.0`,
  remove `@eserstack/test-kit` from `devDependencies` and give the package your
  own name:

  ```json
  {
    "name": "your_package_name",
    "version": "0.0.0",
    "type": "module",
    "exports": {
      ".": "./mod.ts"
    },
    "dependencies": {
      "@eserstack/primitives": "^5.0.0"
    }
  }
  ```

  In `mod.test.ts`, import `node:assert/strict` and rename the assertions in
  both tests. Then `pnpm install` and `node --test` run it:

  ```typescript
  // Before
  import * as assert from "@eserstack/test-kit/assert";
  assert.assert(primitives.results.isOk(result));
  assert.assertEquals(result.value, "Hello, World!");
  // After
  import * as assert from "node:assert/strict";
  assert.ok(primitives.results.isOk(result));
  assert.equal(result.value, "Hello, World!");
  ```

- The `cool-lime-app` and `jsx-runtime-app` recipes are removed with
  `@eserstack/laroux-runtime` and `@eserstack/jsx-runtime`. Start an app with
  `eser kit new laroux-app`; projects already generated keep their files.
- The recipes run on Node: generated projects carry a `package.json` and no
  `deno.json`, and `laroux-app` no longer ships an `.npmrc` for the JSR
  registry.

#### Repository development tooling

- Install with pnpm 11.18.0 and run the scripts through `pnpm cli`. The gate is
  `pnpm cli ok` (oxfmt, oxlint, tsc 7 `--noEmit`, node:test with coverage in
  `etc/coverage.lcov`, and the Go checks):

  ```bash
  # Before
  deno task cli ok
  # After
  pnpm install
  pnpm cli ok
  ```

- The `repl`, `docs`, `coverage-gen`, `container-build` and `container-run`
  manifest scripts are removed; there is no REPL and no generated HTML API
  reference (decision-43). `pnpm cli docs-lint` checks the JSDoc. Shrink the
  code-conventions baseline with
  `node ./pkg/@eserstack/codebase/validate-code-conventions.ts --write-baseline`.
- Per-package `deno.json`, `deno.extra.json` and `gen-jsr-manifests.ts` are
  gone; `package.json` is the only manifest, and the laroux packages list what
  they publish in its `files` field instead of `publish.include`.

## 4.5.2 - 2026-09-17

### Fixed

- **codebase**: align Go secrets validator with TypeScript and speed it up
  (88bd8be)
- **ajan**: pin platform packages to the exact CLI version and publish them
  first (01063c9)

### Changed

- make the platform packages workspace members linked with workspaces (0c089fb)
- **deps**: update all npm and Go dependencies to latest (0af9b58)
- **build**: run the Node and Bun cross-runtime checks from a packed install
  (fa912d7)
- **release**: let post-gate jobs run on a post-publish resume (2511184)
- **release**: make the release chain resumable and prove it on main before
  tagging (0810882)

## 4.5.1 - 2026-09-13

### Fixed

- **codebase**: surface gh stderr on release failures, skip published npm
  (869c90c)

## 4.5.0 - 2026-09-12

### Changed

- **go**: pin toolchain, tidy ajan deps and check go.mod drift in make (7e24ef7)

## 4.4.0 - 2026-09-12

### Fixed

- **ajan**: harden FFI bridge, config parsing and HTTP security (b2f019c)

### Changed

- **go**: pin CI Go to go.mod and bump golangci-lint to v2.13.2 (fd3e4d2)

## 4.3.1 - 2026-08-09

### Fixed

- **security**: pin on resumed sessions, compare DataDir by identity (c06b36c)
- **security**: harden path, TLS pinning, and regex guards (b4ffb79)

### Changed

- **deps**: bump the actions group with 3 updates (#155) (d78ce57)
- **deps**: bump the npm-deps group with 2 updates (#154) (52a8645)
- **deps**: bump the go-deps group with 15 updates (#153) (4a03973)

## 4.3.0 - 2026-08-08

### Fixed

- **build**: mark FFI packages external in all npm builds (1e3ddb3)
- **codebase**: stage only tracked pathspecs during release (20b5c71)
- **codebase**: report correct target version in dry-run release (77cdebf)

### Changed

- docs structure. (35889e5)
- **cli**: make system handlers app-aware, share PATH lookup (168a99f)
- **cli**: ship noskills and laroux as deno-compiled binaries (c58e6bc)

## Notes Released with 4.3.0

### Added

- **codebase:** `validate-server-loc` — generic per-directory LOC ceiling
  validator. Configurable via `directory` (required), `maxLines`,
  `excludeSuffix`, `extension`. Replaces `scripts/noskills-server-loc-check.ts`;
  now wired into precommit on `pkg/ajan/noskillsserverfx`.
- **codebase:** `validate-error-coverage` — generic error-struct field-coverage
  validator. Configurable via `file` (required), `errorObjects`,
  `requiredFields`. Replaces `scripts/noskills-error-coverage.ts`; now wired
  into precommit on `pkg/ajan/noskillsserverfx/errors.go`.

- **kit:** `kit clone` whole-repo mode — repos without `recipe.json` (or with an
  empty one) now copy the entire tree via tarball fetch instead of failing.
- **kit:** `--interactive`/`-i` flag and TTY auto-detect — prompts for missing
  variables when stdin is a terminal, with regex retry on `pattern`.
- **kit:** `--no-post-install` flag — skips post-install commands.
- **kit:** GitHub subpath specifier `gh:owner/repo/sub/path[#ref]`.
- **kit:** stub providers for `npm:` and `jsr:` — parse accepted, `fetch` throws
  "not yet implemented" with a tracking URL.
- **kit:** "Variables applied:" pretty-print to stderr before writing files.
- **kit:** positional target dir — `eser kit clone <specifier> [target-dir]`.
- **kit:** binary file detection in whole-repo mode (33-extension blocklist) to
  avoid mangling PNGs, ZIPs, fonts, etc.
- **kit:** `{{.var}}` substitution now applies to file and directory **names**
  in addition to file contents.

### Changed

- **kit:** `Recipe` schema fields `name`, `description`, `language`, `scale`,
  `files` are now optional in standalone `recipe.json` (lenient clone path).
  Registry entries still require them via `isRegistryRecipe`.
- **build:** the Go shared library is built with `-ldflags=-s -w`, dropping the
  symbol table and DWARF: 40.9 MB → 34.7 MB, measured on darwin/arm64. It is
  copied into every archive that needs FFI, so the saving is paid per binary per
  platform. Nothing consumed the symbols — the library is loaded through a C
  ABI, and Go panics still print stacks from runtime tables.
- **standards:** `formatNumber` no longer uses `toLocaleString`. Its documented
  contract is `"1,000,000"` — a fixed format, not a localised one — so a
  locale-dependent implementation was already wrong, and it returns the
  unseparated string entirely under `deno compile --engine quickjs`, which has
  no Intl. Its test asserted `.includes("1")` and `.includes("000")`, both true
  of `"1000000"`, so it could not observe the behaviour it was named for; it now
  asserts the exact string.
- **cli:** `noskills` and `laroux` ship as standalone binaries again, but are no
  longer separate implementations. `cmd/noskills` was 1,563 lines of Go covering
  a subset of the same commands as `eser noskills` — a fork of the behaviour,
  free to drift, and it had. Both binaries are now `deno compile` entry points
  that mount the SAME module object the `eser` CLI mounts, re-rooted, so
  `noskills next` and `eser noskills next` are one code path with nothing to
  keep in sync. `brew install noskills` and `brew install eser` both work; the
  tap gets a formula per binary.

  `compile.ts` grew a `BINARIES` list and the homebrew updater a matching
  `FORMULAS` list — adding a binary is an entry in each, never an
  implementation. GoReleaser is gone entirely: `compile.ts` cross-builds
  `noskills-server` alongside the deno-compiled binaries, so one pipeline
  releases the whole family at one version into one `SHA256SUMS.txt`.

- **acp:** the `eser-acp` binary is gone. `pkg/ajan/acpfx/shim` is Go code
  linked into the same binary as its callers, so reaching it through a
  subprocess meant `aifx` and `noskillsserverfx` serialising JSON down a pipe to
  a struct they already had in memory — and paying for a second executable to be
  built, shipped, installed, put on PATH, probed for, and explained when absent.
  `acpfx.InProcess` links the two over an in-memory pipe instead; the protocol,
  handshake and capability negotiation are unchanged. `acpfx.Spawn` remains for
  agents that genuinely are other programs (`gemini --acp`, `claude-agent-acp`),
  selectable with `NOSKILLS_ACP_COMMAND`.

  Removed with it: the goreleaser build and brew install line, `ShimCommand` and
  `ShimMissingHint`, the `shimIsAvailable()` PATH probe and ACP provider gating
  in `ajan-bridge.ts`, the shim half of both installers, and the `eser-acp`
  steps in the Windows CI job. **`binPath` on an ACP provider now names the
  vendor CLI** (claude, kiro, opencode) rather than the shim.

  The rewritten tests also corrected a claim the old ones only appeared to
  prove: tool-call surfacing was asserted against the `opencode` backend, but
  passed only because the fake replaced the whole shim. `mapOpenCodeEvent`
  classifies text, done and error and has no tool-call path, so opencode cannot
  surface one. That test now runs against `claude-code`, which does.

- **repo:** the top-level `scripts/` directory is gone; its files moved into
  `etc/scripts/`, which already held the repo's tooling. The installers
  collapsed into **one** `etc/scripts/install.sh` that takes the product as an
  argument (`| sh -s noskills-server`), with `install.ps1` as its Windows
  counterpart (`-Product`). **The public install URL changed** —
  `main/scripts/install.sh` is now `main/etc/scripts/install.sh`. The old URL
  never completed a successful install, so no working setup breaks.
- **codebase:** `WalkSourceFiles` now enumerates untracked-but-not-ignored files
  via `git ls-files --others --exclude-standard`. It previously listed only
  files already in the index, so every validator built on it — runtime-API
  portability, licence headers, filenames, secrets — silently skipped files that
  had been created but never committed. New code is the code most likely to be
  wrong, and it was the only code exempt. The function's own doc comment had
  always claimed untracked files were included.
- **standards:** `FileInfo.mode` and `RuntimeProcess.isAlive(pid)` added to the
  cross-runtime surface. Both existed only as runtime-specific globals before,
  which meant callers either reached for `Deno.*` (breaking under Node) or could
  not express the check at all.
- **ai:** the `claude-code` adapter honours `properties.cwd`, and omits
  `--model` when the configured model is empty. It previously ignored cwd — so
  the same config rooted the agent at the project on the ACP path and at the
  caller's directory on the TypeScript one — and pushed a dangling `--model`
  flag that the CLI rejects.
- **noskills:** `noskills run` drives each iteration through the ai package's
  `claude-code` provider instead of a raw `claude -p` shell-out, and records the
  iteration itself. Previously it discarded the agent's output entirely and
  learned what happened only by re-reading `state.json`, which Claude Code's
  Stop hook was expected to have written — with nothing verifying that it had.
  If the hook was absent or misconfigured, state never moved, the same prompt
  was rebuilt and re-sent, and the loop burned every one of `--max-iterations`
  before reporting "Max iterations reached" rather than the real fault. The loop
  now also surfaces the turn's `stopReason`, so `end_turn`, `max_tokens`,
  `refusal` and `cancelled` are no longer indistinguishable. `execution.driver`
  marks which writer owns the turn so the Stop hook stands down while the loop
  is driving; the two used to be capable of racing read-modify-writes on one
  file. Iteration recording is now a single shared implementation
  (`state/iteration.ts`) with both callers routed through it. Provider selection
  is unchanged in effect where `eser-acp` is absent: the pure-TypeScript adapter
  runs the same vendor binary in the same mode.
- **ai:** `ai ask` default models refreshed across every provider whose default
  had gone stale: `anthropic` and `claude-code` to `claude-sonnet-5` (from the
  dated snapshot `claude-sonnet-4-20250514`), `openai` to `gpt-5.6-terra` (from
  `gpt-4o`, whose `2024-05-13` snapshot has an announced shutdown), and `gemini`
  and `vertexai` to `gemini-3.6-flash` (from `gemini-2.0-flash`, already past
  its shutdown date — Google names 3.6 Flash as its replacement). Two rules now
  govern the table: aliased IDs rather than dated snapshots, so a default tracks
  its tier instead of freezing on the day it was typed; and the balanced tier
  rather than the flagship, since this is what a bare `ai ask` gets. Pass
  `--model` or set `ConfigTarget.Model` for a flagship or a pinned snapshot.
  Note Gemini 3.6 Flash silently ignores `temperature`/`topP`; the Google
  adapters send only those two, so no request breaks, but they have no effect.
- **ajan:** the six `@eserstack/ajan-*` platform `optionalDependencies` (and the
  generated `@eserstack/ajan` dependency of the published CLI) widened to admit
  `^5.0.0` alongside their existing floor. Resolution is unchanged today — no
  resolved version in `pnpm-lock.yaml` moved — but the ranges no longer have to
  be edited during the v5.0.0 bump, which is the step whose omission would be
  silent: an `optionalDependency` matching nothing is dropped by pnpm rather
  than erroring, leaving a stale native binary against a new ABI.
  `codebase/ajan-ranges.test.ts` now enforces that every declared range admits
  the root `VERSION`.

### Removed

- **codebase:** `eser codebase scaffolding` command — use
  `eser kit clone <specifier>` instead.
- **codebase:** `eser codebase init` alias for scaffolding — removed without
  shim; use `eser kit clone`.
- **codebase:** `@eserstack/codebase/scaffolding` JSR export — replaced by
  `@eserstack/kit/recipes`.
- **noskills-client:** `DeltaEvent`, `ToolStartEvent` and `ToolResultEvent`
  removed from the `DaemonEvent` union. **Breaking.** Nothing has ever emitted
  them — the daemon's only translation point (`noskillsserverfx/fanout.go`) has
  no case for `delta`, `tool_start` or `tool_result`, and neither worker sends
  them. A client narrowing on those variants was matching on dead branches.
  Assistant text and tool calls arrive inside `SdkEvent` (`sdk_event`), which
  the same release adds to the union for the first time.

### Migration

- `eser codebase scaffolding gh:owner/repo` → `eser kit clone gh:owner/repo`
- `eser codebase init` → `eser kit clone <specifier>`
- `--var key=value` and `--interactive` work identically
- `--skip-post-install` is now `--no-post-install`
- YAML `.eser/manifest.yml` is no longer read; use `recipe.json` (`variables`,
  `postInstall`, `ignore`) instead

- **noskills:** AskUserQuestion confirmation tokens — mechanical enforcement
  that agents asked the user before submitting discovery answers. Per-question
  STATED/INFERRED marking via PostToolUse hook
  (`noskills invoke-hook post-ask-user-question`) and next.ts validation.
- **noskills:** merged listen-first + mode selection entry menu with recursive
  context-sharing.
- **noskills:** automatic spec classification from discovery text, with
  REFINEMENT confirmation.
- **noskills:** userContext migration from `string` → `readonly string[]` with
  backward-compat shim in persistence.normalizeStateShape.

### Changed

- **noskills:** behavioral platforms (Cursor, Windsurf, Copilot) now default
  discovery answers to INFERRED since they lack PostToolUse hook support.
  REFINEMENT will surface all answers for confirmation on these platforms.

## 4.1.56 - 2026-04-06

### Changed

- **ajan:** lazy-load FFI backends with async open
- **noskills:** rename REVIEW→REFINEMENT, DRAFT→PROPOSAL phases
- **noskills:** update phase names, add Jidoka enforcement and review dimensions

## 4.1.55 - 2026-04-05

### Added

- **noskills,codebase:** add Jidoka enforcement, review dimensions, ajan version
  sync

## 4.1.54 - 2026-04-04

### Added

- **noskills,shell:** add learnings, diagrams, follow-ups, xterm vterm
- **shell,noskills:** add TUI widget system and spec delegation workflow

### Fixed

- **ajan,cli:** use .wasm.bin variant to bypass deno compile wasm validation

## 4.1.53 - 2026-04-04

### Added

- **noskills,shell:** add learnings, diagrams, follow-ups, xterm vterm
- **shell,noskills:** add TUI widget system and spec delegation workflow

## 4.1.52 - 2026-04-02

### Fixed

- **noskills-web:** sanitize error responses and add missing dependency

## 4.1.51 - 2026-04-02

### Added

- **noskills:** add web dashboard, event system, and TUI tab bar
- **noskills:** add project root discovery and two-tier rule delivery
- **noskills:** add multi-user identity, discovery modes, and plan-based specs

### Changed

- **noskills:** remove FREE phase, make IDLE default permissive state and
  auto-generate spec slugs

### Fixed

- **codebase:** validate all path parts upfront and fix nested object traversal
  in setPropertyByPath
- **ai:** pipe prompts via stdin to avoid E2BIG on large inputs
- **shell:** suppress pty tcgetattr noise and skip type-check on compile

## 4.1.50 - 2026-04-02

### Added

- **noskills:** add multi-user identity, discovery modes, and plan-based specs

### Changed

- **noskills:** remove FREE phase, make IDLE default permissive state and
  auto-generate spec slugs

### Fixed

- **codebase:** validate all path parts upfront and fix nested object traversal
  in setPropertyByPath
- **ai:** pipe prompts via stdin to avoid E2BIG on large inputs
- **shell:** suppress pty tcgetattr noise and skip type-check on compile

## 4.1.49 - 2026-04-01

### Added

- **noskills:** add multi-user identity, discovery modes, and plan-based specs
- **noskills:** add pack management system and consolidate ajan build targets

## 4.1.48 - 2026-04-01

### Added

- **noskills:** add pack management system and consolidate ajan build targets

## 4.1.47 - 2026-04-01

### Added

- **ajan,noskills,shell:** add ajan Go bridge, noskills manager, and shell TUI
  primitives

### Changed

- **ajan:** replace node:ffi with koffi for Node.js FFI backend
- **ajan:** simplify FFI env vars and remove per-runtime backend selection

### Fixed

- ***:** broaden Go version regex, use relative imports, and normalize YAML
  formatting
- ***:** harden regex patterns against ReDoS and patch prototype pollution
- **ajan:** update error messages to recommend package install over local build

## 4.1.46 - 2026-04-01

### Added

- **ajan,noskills,shell:** add ajan Go bridge, noskills manager, and shell TUI
  primitives

### Changed

- **ajan:** replace node:ffi with koffi for Node.js FFI backend
- **ajan:** simplify FFI env vars and remove per-runtime backend selection

### Fixed

- ***:** harden regex patterns against ReDoS and patch prototype pollution
- **ajan:** update error messages to recommend package install over local build

## 4.1.45 - 2026-04-01

### Added

- **ajan,noskills,shell:** add ajan Go bridge, noskills manager, and shell TUI
  primitives

### Changed

- **ajan:** replace node:ffi with koffi for Node.js FFI backend
- **ajan:** simplify FFI env vars and remove per-runtime backend selection

## 4.1.44 - 2026-03-30

### Added

- **noskills:** add spec splitting, git write-bypass detection, and batch task
  completion

## 4.1.43 - 2026-03-30

### Added

- **noskills:** add FREE mode, OpenCode/Codex/Copilot CLI adapters, and live
  state machine coaching

## 4.1.42 - 2026-03-30

### Added

- **noskills:** add per-tool interaction hints and require explicit --spec flag

## 4.1.41 - 2026-03-29

### Added

- **noskills:** add adapter pattern for sync engine with full Kiro integration

## 4.1.40 - 2026-03-29

### Changed

- **noskills:** update Twitter handle typo

## 4.1.39 - 2026-03-29

### Added

- **noskills:** discovery review phase, verifier agent, --spec flag
- **noskills:** deep discovery, ID-based debt, sub-agent delegation

## 4.1.38 - 2026-03-29

### Added

- **noskills:** discovery review phase, verifier agent, --spec flag
- **noskills:** deep discovery, ID-based debt, sub-agent delegation

## 4.1.37 - 2026-03-28

### Added

- **noskills:** make discovery phase probe deeper instead of relaying verbatim

## 4.1.36 - 2026-03-28

### Added

- **noskills:** batch concern add, phase-aware options, one-at-a-time discovery
  flow

## 4.1.35 - 2026-03-28

### Added

- **noskills:** use PATH-based CLI detection and update setup docs

### Fixed

- **codebase:** harden regex patterns and prototype pollution guards

## 4.1.34 - 2026-03-28

### Added

- **noskills:** replace availableActions with interactiveOptions for native tool
  UX

## 4.1.33 - 2026-03-28

### Added

- **noskills:** add agent detection, session-start hook, and IDLE actions

## 4.1.32 - 2026-03-28

_Maintenance release._

## 4.1.31 - 2026-03-28

### Added

- **noskills:** replace filesystem concern loading with static imports

## 4.1.30 - 2026-03-28

### Added

- **standards:** add TTY detection and raw mode to cross-runtime process

## 4.1.29 - 2026-03-28

### Added

- **noskills:** add execution engine, hooks, TUI prompts, and output formatting

## 4.1.28 - 2026-03-27

### Changed

- ***:** consolidate all config under .eser/ directory

## 4.1.27 - 2026-03-27

### Fixed

- **codebase:** emit maintenance release section instead of throwing on
  chore-only changelogs

## 4.1.25 - 2026-03-27

### Changed

- **standards:** rename runtime to cross-runtime, registry to collections

## 4.1.24 - 2026-03-27

### Added

- **codebase:** add group aliases in help, fix semver version check

## 4.1.22 - 2026-03-27

### Added

- **cli:** add "." alias for codebase submodule

## 4.1.20 - 2026-03-26

### Changed

- **laroux:** split server/CLI into laroux-server and slim down laroux to shared
  types

## 4.1.19 - 2026-03-26

### Added

- **noskills:** introducing noskills.

## 4.1.18 - 2026-03-26

### Fixed

- **workflows:** circular dependency issues is fixed by removing codebase
  dependency.

## 4.1.17 - 2026-03-26

### Fixed

- **stream:** circular dependency issues is fixed by removing encode/decode
  exports.

## 4.1.16 - 2026-03-26

### Added

- **ai:** introducing @eserstack/ai

## 4.1.15 - 2026-03-26

### Added

- **shell:** scalable module system.

### Fixed

- **codebase:** prompt was incorrectly placed.

## 4.1.14 - 2026-03-26

### Added

- **streams:** introducing @eserstack/streams

## 4.1.13 - 2026-03-25

### Added

- **streams:** introducing @eserstack/streams.

## 4.1.12 - 2026-03-19

### Fixed

- **ci:** allow homebrew/nix update jobs to fail when app credentials missing.
- **ci:** skip homebrew/nix jobs when app credentials not configured.

## 4.1.11 - 2026-03-19

### Fixed

- **ci:** add checkout step to upload-assets job.

## 4.1.10 - 2026-03-19

### Changed

- **deps:** bump google.golang.org/grpc from 1.79.2 to 1.79.3 in /apps/services

## 4.1.9 - 2026-03-18

### Fixed

- **codebase:** convert validate-licenses to createFileTool factory

## 4.1.8 - 2026-03-16

### Fixed

- **codebase:** fixed changelog generation scripts

## 4.1.7 - 2026-03-16

### Fixed

- **codebase:** fixed changelog generation scripts.

## 4.1.6 - 2026-03-16

### Added

- **codebase:** gh sub-commands
- **codebase:** release, rerelease and unrelease commands.

### Changed

- ***:** updated documentations.

## 4.1.5 - 2026-03-14

### Added

- **codebase:** categorized codebase tools.
- **codebase:** updated validate-commit-msg tool to support multiple and
  asterisk scope.

## 4.1.4 - 2026-03-14

### Added

- **codebase:** categorized codebase tools.
- **codebase:** updated validate-commit-msg tool to support multiple and
  asterisk scope.

## 4.1.3 - 2026-03-14

### Fixed

- **codebase:** resolved some security issues

## 4.1.2 - 2026-03-14

### Added

- **standards:** walk and colors features for various runtimes.
- **functions:** context-aware tasks, and adapters.
- **bundler:** add Deno module resolution fallback for npm packages
- **bundler:** add projectRoot configuration for module resolution
- **bundler:** enhance Deno bundler output mapping for entry keys
- **bundler:** enhance server action handling with client stubs and reference
  symbols
- **bundler:** implement server action transformation and manifest generation
- **bundler:** add server externals plugin to bundler configuration
- **bundler:** enhance server and client bundling with externals support
- **bundler:** implement policy for external import specifiers in bundling
  process
- add support for imports, dependencies, and devDependencies in package loader
- **laroux:** laroux packages are introduced.
- **bundler:** introduce new testing framework and enhance CSS processing
  capabilities
- added formatting utilities in @eserstack/standards for better number, size,
  duration, and percentage representation.
- introduced new utilities in the @eserstack/standards package, including date
  and time formatting, internationalization, and string interpolation functions.
- **fp:** introduced new utility functions, including chunk, get, groupBy,
  keyBy, and memoize, along with their respective tests and benchmarks.
- added @eserstack/primitives package to provide utility functions and promises.
- CLI and documentation enhancements
- ***:** add FakeServer and temp directory utilities for testing
- **@eserstack/cs:** minor changes to ready shipping.
- ***:** bump all versions feature

### Changed

- **laroux:** update project structure and configuration for laroux-app
- **laroux:** enhance regex patterns to prevent ReDoS vulnerabilities
- **laroux:** enhance global type definitions for Laroux runtime
- **laroux:** add return types to various functions for improved type safety
- **bundler:** streamline module and chunk manifest generation
- **standards:** simplify runtime entry points by consolidating to a single
  default path.
- **@eserstack/cs:** remove builders and config files; update CLI and generate
  functionality
- bumped to deno version 2.x

### Fixed

- **codebase:** resolved some security issues
- **codebase:** check-licenses pwd fix.
- shebang consideration.
- **bundler:** update import map resolver for object property access.
- **bundler:** enhance import map resolver
- **bundler:** prevent import path rewriting for action modules
- **bundler:** include server action files in server bundling process
- **laroux:** mark action-registry as external in the bundler configuration to
  ensure bundled actions share the server's registry.
- **laroux:** update dynamic import paths in middleware and route dispatchers to
  comply with Deno's publishing requirements by using file:// protocol.
- **laroux:** mark action-registry as external in the bundler configuration to
  prevent inlining of a local copy, ensuring shared usage of the server's
  registry.
- **laroux:** ensure dynamic imports of server actions are assigned to a
  variable to comply with Deno's publishing requirements, improving import
  handling.
- **laroux:** improved server action loading logic in main.ts to check for the
  existence of the actions file before attempting to import it, providing better
  error handling.
- excluded templates from deno tooling.
- added .npmrc files to templates.
- **laroux:** npm publishing fix.
- **laroux:** improve handling of undefined values in logging and JSR resolver
  plugin
- **laroux:** improve handling of undefined values in various functions
- **laroux:** improve error handling and path management in various functions
- **bundler:** update main entrypoint handling to support null values and custom
  entry names
- **bundler:** update Tailwind CSS plugin reference in deno.json to use
  tailwind-plugin.ts.
- **bundler:** enhance chunk extraction logic to locate component exports when
  proxy files are absent.
- **bundler:** enhance map decoding logic to handle null values more
  effectively.
- **bundler:** improve buffer decoding to handle null/undefined inputs safely.
- **bundler:** the referenceFile is calculated as a relative path from the CSS
  module's directory.
- **logging:** specify FormatterFn type for default text and ANSI color
  formatters for improved type safety.
- **bundler:** ensure stop method returns a promise for consistent behavior.
- updated validation commands in package.json to use the new validation
  structure for licenses.
- **@eserstack/cli:** --help identifier fix.
- jsr package name resolution bug.
- ensure output writer lock is released on write failure
- **scripts:** version bump script
- **scripts:** deno.jsonc -> deno.json
