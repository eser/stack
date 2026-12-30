# Measure the single eser distribution

Use these checks to compare the candidate to the pre-migration workspace.
[ADR 0012](../adr/0012-single-eser-package.md) and
[ADR 0013](../adr/0013-skills-for-people-and-agents.md) were accepted on
2026-12-30. Run from the root with the installed toolchain.

```bash
node etc/scripts/eser-inventory.ts > etc/temp/m10-map.json
pnpm -r build
pnpm -r --filter "./pkg/@eserstack/*" pack --pack-destination etc/temp/m10-packs
node etc/scripts/preflight-library-consumer.ts --packs etc/temp/m10-packs
node --input-type=module -e '
import * as fs from "node:fs";
import * as inventory from "./etc/scripts/eser-inventory.ts";
const libs = (await inventory.workspace()).filter(({ manifest: m }) => m.exports && !m.private);
const sizes = libs.map(({manifest: m}) => fs.statSync("etc/temp/m10-packs/" + m.name.slice(1).replace("/", "-") + "-" + m.version + ".tgz").size);
console.log(libs.length, sizes.reduce((a,b) => a+b, 0));
'
```

## Acceptance limits

On 2026-12-30, version 5.1.0 at 7eb6f8a, the 34 public library tarballs
totalled 1,231,812 bytes on macOS arm64 with Node 26.14.0 and pnpm 11.18.0.
Keep the complete eser tarball at or below **1,478,174 bytes** (120%, rounded
down). Exclude the three launcher and 16 platform packages from the baseline.
A clean pnpm consumer resolved all 34 libraries from local archives. All 244
JavaScript entry points loaded and their declarations passed type checking.
Use a separate process with the react-server condition for the two Flight
adapters. Preserve the Laroux bootstrap source used by the client copier.

The [v5.1.0 release](https://github.com/eser/stack/actions/runs/44199951059)
took 1,876 seconds from creation to completion. Require a shorter successful
run with the same release targets. Use
`gh run view 44199951059 --json createdAt,updatedAt,jobs` and the candidate
run's equivalent. Report queue time separately. A local rehearsal measures
only local work.

## Consumers and compatibility

The inventory covers 249 source exports including the four test utilities.
Regenerate it after changes to m-6 bridge bindings or m-7 Laroux entry
points. Keep both Go modules. Classify each platform package as a release
asset. Preserve the existing archive names used by installed updaters.

Use the commands map for eser, laroux, noskills and eser-posts. Route CLI
execution through public eser/shell and eser/logging APIs and use
eser/core/streams, events, functions and primitives for shared behavior.
Preserve the Go command implementations. For migration fixtures, include
the vanilla-app, library-pkg and laroux-app recipes under .eser/recipes,
including manifest dependencies, tests and configuration. Find consumers
with `git grep -l @eserstack/ -- .eser/recipes pkg etc/scripts cmd`.

## Offline fixture

After staging the candidate, run `sh etc/scripts/check-eser.sh`. It installs
one package with scripts disabled in an empty temporary directory. It uses
local copies of the signed assets and checks both bridge profiles. The
18-guide snapshot measured 576,128 bytes of JSON before compression.

Keep the CLI dependency-free at npm install time. Prefer existing Go modules
for system services, including terminal emulation. The native macOS arm64
library grew from 11,884,930 to 12,050,274 bytes. The WASM profile stays at
8,811,536 bytes. JavaScript adapters for framework, provider and tool
integrations declare optional peers. Install the peers for the adapter in use.

## Migrate one consumer

Generate the map in the checkout and review the output before replacing a file.

```sh
node etc/scripts/eser-inventory.ts > etc/temp/eser-inventory.json
go run ./cmd/eser codebase dist migrate-eser --file app.ts > app.new.ts
go run ./cmd/eser codebase dist migrate-eser --command "npx laroux build"
```

Type imports, literal imports, re-exports and require calls keep their quotes
and surrounding source. Review computed imports and unmapped paths on stderr.
Run again to check for a clean second pass. Replace the old dependencies with
the single release of `eser` and the peers listed by the adapters in use.
Run `npx eser laroux`, `npx eser noskills` and `npx eser posts`. The original
packages remain available at their last releases. Publishing or deprecating
them is a separate owner action.

Before npm publication, revert the cutover to restore the previous build.
After publication, ship a corrected version and keep all published tags and
their verified assets available. Never reuse a version for different bytes.

## Rehearsal results

The previous release took 31 minutes 16 seconds, with one second from creation
to the first job start and 5 minutes 31 seconds in Publish. The new workflow
still needs a hosted run for a comparable measurement. The macOS arm64 host
preflight took 58.808 seconds before the change and 41.312 seconds in the
first successful rehearsal. Later runs took 36.274 and 31.290 seconds.
These local samples include builds and exclude CI queues. Caches were warm.

The host tarball measured 1,327,300 bytes (+7.75%), below the 1,478,174-byte
limit. Release builds include 16 manifest entries instead of four and must
pass the same size check. The generated map exposes 838 paths.

All 249 original export keys have destinations. The previous
`@eserstack/posts/domain` maps to `eser/posts/business`. Three new workspace
paths expose logging configuration, sinks and shell prompts. The first
offline npm install added one package in under one second. The original full
consumer installed 34 local library archives with peers. A consumer requesting
every optional peer also installs their transitive dependencies. Use the
offline fixture for the default installation and the peer fixture for the
complete API.
