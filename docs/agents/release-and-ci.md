# eser/stack Release Pipeline and Workflows

Facts about the eser/stack release pipeline and workflows that the
release-and-ci skill refers to.

## Versions and Commands

- The workspace builds the modules for one npm distribution, `eser`.
  `VERSION` is the only release version. Do not bump the Go modules separately.
- The release commands run through the manifest scripts:
  - full gate: `pnpm ok` (`eser ok`, on the Go eser);
  - release preflight: `pnpm preflight` (`eser preflight`);
  - release: `pnpm cli codebase release <patch|minor|major|same>` (also
    `pnpm cli release`);
  - `pnpm cli codebase rerelease`, `pnpm cli codebase unrelease`;
  - bump without releasing: `pnpm cli codebase versions`;
  - changelog: `pnpm cli codebase changelog-gen`, which moves the `Unreleased`
    notes into the section it writes (`InsertIntoChangelog` in
    `pkg/ajan/codebasefx`).

## Single-package release

The [migration guide](eser-migration.md) records the size limit, CI comparison,
import tool and rollback. The release owner chooses the next breaking version.
The npm project `eser` must trust the GitHub `build.yml` publisher for OIDC.
Keep JSR frozen. Leave the legacy npm releases available.

1. Run `pnpm ok` and `pnpm preflight`. The latter builds the host bridge, WASM,
   CLI archives and TypeScript modules. It exercises the old updater and the
   Homebrew and Nix generators. Two external consumers test the tarball in
   parallel. One works offline with only eser. The second installs the optional
   peers, type-checks public exports and serves a Laroux app.
2. A release tag starts the native builds and draft notes. The staging folders
   under `pkg/@eserstack` supply the [16 raw assets](native-assets.md). The
   manual `publish-ajan.yml` workflow only produces inspection artifacts.
3. The read-only `package-eser` job signs the manifest, builds the final archive
   and tests those exact bytes. The SHA-512 output travels independently from
   the artifact. Upload raw assets, digest and archive to the draft before
   making the GitHub release public. Keep the updater archives and cosign bundles.
4. The OIDC job compares the archive digest, verifies all raw downloads and
   checks the exact version on npm. Only a 404 on a full run permits an npm
   write. Matching integrity skips the write. Other failures stop publication.
   Homebrew and Nix follow successful verification.

## Resuming a release

Retry failed jobs on the original workflow run to reuse its tested artifact.
For a new dispatch with the release tag, `full` checks the tree again. Once
the tarball is attached, the job downloads it and its digest and runs the
consumers against it. `post-publish` requires that archive and matching npm
integrity. It cannot create an npm version. Never retag a published version.

## Workflows

| Workflow                  | Trigger                                                                                          | Purpose                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `build.yml`               | push, pull_request, `v*` tags, manual                                                            | The Integrity Pipeline: validation, preflight on `main`, the full release on a tag                            |
| `publish-ajan.yml`        | manual                                                                                           | Builds native inspection artifacts without registry access                                                    |
| `codeql.yml`              | push and pull_request to `main`, weekly                                                          | CodeQL analysis                                                                                               |
| `ffi-workers.yml`         | push and pull_request changing `.node-version`, a `package.json`, `pkg/` or the Go build, manual | The `*.ffi.test.ts` suites and the bridge's worker-thread tests on Linux and macOS (decision-14, decision-37) |
| `laroux-smoke.yml`        | called by `build.yml` on push and pull_request, manual                                           | The packed `laroux` in a new laroux-app: dev, build and serve on Linux and macOS (TASK-237)                   |
| `pr-labeler.yml`          | pull_request                                                                                     | Labels pull requests from `.github/pr-labeler.yml`                                                            |
| `sync-issue-labels.yml`   | push to `main` changing `.github/issue-labels.yml`, manual                                       | Syncs the issue label set                                                                                     |
| `update-contributors.yml` | weekly, manual                                                                                   | Refreshes the contributors list                                                                               |

## Runners and Permissions

- Linux jobs run on `ubicloud-standard-*-arm` or `ubuntu-24.04-arm`;
  `macos-latest` and `windows-latest` only for jobs that need that platform.
- `codeql.yml` runs on `ubuntu-latest` (x64) on purpose, with the reason in a
  comment: it is CodeQL's primary supported platform.
- `build.yml` grants `contents: write` and `id-token: write` at the workflow
  level; read-only jobs declare `contents: read`.
- The Codecov upload in `validate` is non-failing when its secret is empty, so
  fork pull requests pass.

## Release preflight in CI

CI runs offline pipeline tests alongside `bash .github/scripts/preflight.sh`
and requires both to pass. One runner builds the bridge, WASM and
libraries alongside the CLI archives.
Once both groups pass, packaging reuses the staged host binaries. Local
`pnpm preflight` runs the same manifest steps sequentially. On main the
consumer check covers Linux laroux smoke tests, so the separate smoke job
runs only on macOS. Pull requests retain both platforms.
Integrity runs the macOS native size and dependency checks during the
laroux build. Once the candidate is packed, the fresh app and the separate
npm FFI consumer run concurrently. The consumer uses `--built` to pack
the same standards and ajan outputs without a second emit. The library
builds read workspace sources. On macOS, four workers in one Node process
share the library builder. Each package still runs its own compiler and
checks emitted imports. Custom scripts and lifecycle hooks run through
pnpm. Only ajan waits for the native and WASM files before emitting into
its shared output directory. Linux retains its own FFI job.

The macOS consumer job reuses pnpm registry metadata and content plus
npm's download cache. Its key rotates weekly and follows the tool pins,
manifests, recipe and consumer script. The native worker expands the pnpm
archive during Node setup. On a miss, a temporary project fetches the
recipe dependencies and library peers except eser during compilation. The consumer
saves the registry archive during app checks and runs
the strict type check alongside the build and server probes. The job waits
for all three results. Local tarball paths, generated
projects, lockfiles and installed modules are never restored. Both consumers
install the current tarballs in fresh directories with network fallback.

Linux FFI and macOS laroux seed the Node distribution and pnpm cache
before workspace installation. The key includes OS, architecture, Node pin,
package manifest and lockfile. Consumers check both tool versions and
always run a frozen install. macOS uses a verified cached Node binary
directly and tries the read-only offline pnpm store first. Missing tools
use the standard setup actions. An incomplete store falls back to the
network with the same frozen lockfile. Both native CLIs share one build.

All validation groups use the same Ubuntu ARM pool.
Conventions and Go lint skip Node and pnpm setup. The conventions cache
tracks both module manifests, checksums and its package list. Changes to the
shard scripts only invalidate the affected test caches. Both Go shards start compiling during
Node setup. Both build eser with `-race` to reuse the test dependencies.
On a shard 1 cache miss, setup-go first restores the preflight cache for
the pure Go fixtures. The tests still build their versioned binaries with
`CGO_ENABLED=0` and `-trimpath`, compiling missing objects locally. The validation
step waits for the build result after installing dependencies and loading
the test plan.

Conventions, Mux and the two Go test shards share compiled objects and
module downloads through `.github/actions/go-build-cache`. Each job has
its own key under a common OS, architecture and Go version prefix. After
an exact miss it tries its own previous build, then a compatible sibling.
A successful job saves a new entry under its own key. A completely empty
cache cannot serve another simultaneous first build. Go checks build
inputs on reuse and the tests still run with `-count=1`. Resumed tags
keep setup-go caching so older trees need no local action.

Windows checks out the Go sources and embedded assets used by the server,
installer and bridge tests. It omits unrelated docs and root library tests.
Actions transfers one tar file. Windows System32 tar expands the build
objects and module downloads without restoring ownership or timestamps.
Smoke builds omit VCS stamps and the temporary ZIP uses stored entries.
Go expands the module sources. A miss first
tries the previous cache and then setup-go. The server, DLL and bridge
tests start together. Each branch logs its duration and exit code.
The installer test binary compiles during server installation and runs
from cmd/noskills. The two installations run in sequence because both write
the user PATH. A fresh PowerShell process checks the persisted PATH.

## Timing and validation groups

Use `pnpm ok` for the full local gate. To run the full TypeScript group, use
`go run ./cmd/eser workflows run -e precommit --group typescript`. The other
groups are `conventions`, `go-lint` and `go-tests`. Each step belongs to one
group. Keep native builds in the TypeScript group before consumers and coverage.
CI runs the full TypeScript suite on the same Ubuntu ARM image as preflight
with four test workers, one
native and WASM build and one LCOV upload. On main pushes the required
preflight owns the WASM size and dependency checks. Local validation and PRs
still check both. The laroux smoke job starts host CLI and bridge builds
before Node setup and waits for their result before packing. A separate
step verifies the packed candidate outside the workspace. It emits the
ajan TypeScript package after
the bridge because both write to the same output directory. Its Go cache
key tracks both modules and their checksums. The staged eser binary creates
and migrates the consumer project.

To reproduce the jobs locally, use the pinned toolchains from the repository
root.

```sh
# Go shard 1 or 2, with Bash and jq
GOFLAGS=-p=4 GORACE=atexit_sleep_ms=0 ESER_GO_TEST_SHARD=1 go run ./cmd/eser workflows run -e precommit --group go-tests

# Full TypeScript job
ESER_NODE_TEST_GROUPS=1 ESER_NODE_TEST_CONCURRENCY=4 go run ./cmd/eser workflows run -e precommit --group typescript

# Packed laroux consumer
bash .github/scripts/laroux-smoke.sh
```

The TypeScript job builds its workflow CLI during Node setup. On main
pushes it shares the CLI with conventions while the native and WASM
builds run. Only a successful final worker status permits the TypeScript
checks to start. Other events keep the WASM checks after Node setup.

CI shares a Node process only among tests on the same line of
`.github/scripts/node-groups.txt`. Each line lists a package directory and
test paths relative to it without `.test.ts`. A missing or duplicate entry
fails the job. Unlisted files run in separate processes. Keep tests that
change globals, depend on fresh module state or install process hooks
isolated. Compare LCOV and test counts against the fully isolated
`pnpm cli test` before changing a group. Local `pnpm ok` stays isolated.

On a cold main push, conventions builds SQLite's libc dependency and
`net/http` together with race instrumentation and uses the workflow CLI
built by TypeScript for the same run, attempt and commit.
The bridge tests and validators run alongside the connection
suite, including compilation of its test-only SQLite driver. If the shared
CLI is unavailable, conventions builds it locally. On a cache hit and for other events the local race
build runs first, then all three checks in parallel. All must pass. Shared Go cache keys include the runner image OS
so an image migration starts with a fresh set of compiled objects.
On a shared cache miss, Mux reuses preflight's pure Go objects.
Mux Sessions starts its full race suite with the original PATH while
building and testing the pure Go server without Node. It waits for the
race suite before repeating the targeted race tests without Node.
Any failure fails the job.
The pure Go server, golden CLI and release fixtures share dependencies
compiled with `CGO_ENABLED=0` and `-trimpath`. Both golden and bridge tests use `-race -count=1`.
The Mux job builds the CLI and server together and runs the noskillsserverfx
and cmd/noskills-server race suites. Conventions schedules
connfx first, followed by appcontext and ajan. The two weighted Go groups
cover acpfx, aifx, muxfx and vt with the race detector. The no-Node job
also keeps its pure Go muxfx and vt tests. Edit `.github/scripts/go-conventions.txt`
and `.github/scripts/go-mux.txt` to change assignments. These files also
identify the corresponding Go caches. The planner excludes only the import
paths in `ESER_GO_MUX_PACKAGES` and `ESER_GO_CONVENTIONS_PACKAGES` and the
bridge directory in `ESER_GO_CONVENTIONS_BRIDGE`. Local shards and resumed
tags keep all packages in their two-shard plan, with the bridge running after
the second root group.

Both Go shards discover packages with `go list -find -race` and skip
bridge discovery when conventions owns that module. Each publishes its
exact cache result as an artifact before Node setup. Both must restore
their exact key to use the warm plan. A fallback or miss selects the cold
plan for both. Partial retries reuse the original flags. Missing or
ambiguous flags stop validation to prevent two different assignments.

CI sets `ESER_GO_RUNNER_LAYOUT=shared` on both shards. Shard 1 owns
codebasefx, legacy-forwarder, cmd/noskills and workflowfx because their
tests compile pure Go binaries. Local and resumed runs keep the previous
split. Cold runs balance total package cost without a fixed surcharge for
the first shard. Warm runs assign the longest
remaining packages to the next available test slot. Locally
set `GO_TEST_PROFILE=cold` or `GO_TEST_PROFILE=warm` (the default) on both
shards. Each runs `go test -race -count=1 -json` and verifies its package list.
In the current validation matrix, both shards and conventions omit DWARF
from test binaries and leave vetting to the required go-lint job, which runs
`go vet ./...` in both modules. Standalone shards and resumed tags keep
the default test flags.

On main pushes preflight publishes an immutable `go-plan` snapshot. Other
events use the plan job. Full reruns may replace all artifacts. Each cold
shard saves its timings alongside the Go objects under its run ID and
shard number. A warm retry uses that file only for recording, never for
package selection. Each shard retains the complete cold partition even
when packages move to the other runner on a warm retry. History rejects
duplicate assignments within each profile. The next run reads
the two `go-times-v4-` artifacts from the latest successful main push.
Each window holds up to three samples for one package and cache profile.
The planner takes their median. A sample adds the package test time to
its own build, vet and link times from Go's `-debug-actiongraph` output.
Shared dependencies are excluded. The graph stays in the temporary
directory and only numeric samples keyed by package are uploaded.
They expire after 14 days. The fallback in `.github/scripts/go-times.json`
uses cold measurements on macOS arm64 with four slots and warm measurements
from [Ubuntu ARM](https://github.com/eser/stack/actions/runs/53153721211/attempts/2).
Local-only assignments retain the previous estimates. Unknown packages
start at 500 ms. Only the live list determines membership.

Tag pushes check for a completed, successful push of the same commit to main in
the same repository and workflow. The latest attempt must contain all five
validation jobs, the mux check and preflight. An incomplete run, a missing
check or an API error runs those checks on the tag. Manual recovery never uses
this shortcut. Both native builds start independently. The release gate waits
for them and the required checks before allowing writes. A failed validation
can therefore consume extra build minutes. The upload job retries each file
independently with up to four workers and keeps the draft private on failure.

**Pipeline timings** runs asynchronously after Integrity Pipeline completes.
It reads the exact triggering attempt and runs only default-branch scripts.
Elapsed time includes pipeline shutdown and excludes the reporting workflow.
The summary splits workload and reporting seconds. Its combined total is
a lower bound while the reporting job is still running. After it finishes,
run `bash .github/scripts/pipeline-timings.sh REPORT_RUN_ID [REPORT_ATTEMPT]`
with authenticated GitHub CLI access for the final total. Use the run ID of
Pipeline timings, whose title identifies the source run and attempt.
Main targets are under 90 seconds elapsed and 720 unweighted runner-seconds
including reporting. Fresh tags retain their ten-minute target and
v6.0.1 runner budget. Only successful first-attempt pushes trigger budget
comparisons.

| Baseline                                                          | Elapsed | First runner | Total runner time |
| ----------------------------------------------------------------- | ------: | -----------: | ----------------: |
| [Main](https://github.com/eser/stack/actions/runs/52890052661)    |   724 s |          3 s |           1,348 s |
| [Release](https://github.com/eser/stack/actions/runs/52890233841) | 1,291 s |          4 s |           1,326 s |

Elapsed time ends when the last workload finishes. Total runner time sums
overlapping jobs and excludes the report itself. Compare like runner types
before estimating cost. Different platforms have different rates. Check the
validation source summary before comparing a tag that reused checks with one
that ran them all.

Run `bash .github/scripts/test-pipeline.sh` for offline checks of the summary,
upload retries and trusted main selection.
