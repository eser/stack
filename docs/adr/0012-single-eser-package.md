# Publish the TypeScript libraries and CLI as one eser package

## Status

Accepted on 2026-12-30. [Milestone m-10](../../backlog/milestones/m-10%20-%20m10-single-eser-npm-package.md) tracks TASK-408 through TASK-423 and the skills work in ADR 0013. The current release process
stays in place until the cutover passes a rehearsal.

## Context and Problem Statement

At [5.1.0](../../VERSION), the [workspace](../../pkg/@eserstack/) contains
34 libraries, three launchers, 16 platform packages and a private test kit.
They share a version. The [release workflow](../../.github/workflows/build.yml)
publishes platform packages before the libraries and launchers. Each registry
write can fail after another has succeeded. Repeating the build after preflight
also separates the bytes tested from the bytes published.

The [v5.1.0 run](https://github.com/eser/stack/actions/runs/44199951059)
took 31 minutes 16 seconds. The two publish jobs together took 7 minutes
56 seconds, including setup. Reducing the number of writes addresses partial
releases. Shortening the full run also requires work on the build graph.

## Decision Drivers

- Make one npm version sufficient to install a consistent set of modules.
- Let an external developer build the same extensions as the project itself.
- Keep a core import usable without a provider SDK, React or native code.
- Preserve Go services, browser support and offline use of installed tools.

## Considered Options

1. Keep the workspace releases and retry missing versions. Existing imports
   survive, but the registry can still contain a partial release.
2. Group libraries by product. This limits install size while leaving several
   publish operations and version relationships.
3. Publish one `eser` tarball with explicit subpaths. This changes imports and
   increases the base download, but all JavaScript modules arrive together.

## Decision Outcome

Choose option 3 for the next breaking migration. Keep `VERSION` as the release
source. Use the existing npm name `eser` for both the library and the CLI.
Module boundaries survive independently of the source tree layout.

### Public imports and extension contracts

| Entry point     | Responsibility                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `eser`          | Side-effect-free library entry point. The bin starts the CLI separately.                                                  |
| `eser/core`     | Shared utilities with direct imports such as `eser/core/fp` and public test helpers                                       |
| `eser/laroux`   | Framework, React integration, runtime and build tools                                                                     |
| `eser/noskills` | Client and command integration                                                                                            |
| `eser/ajan`     | Go bridge contracts, native and WASM adapters                                                                             |
| `eser/ai`       | Agent and provider contracts and adapters                                                                                 |
| `eser/skills`   | Public catalog, reading and project installation for people and agents ([ADR 0013](0013-skills-for-people-and-agents.md)) |

Expose the remaining tools under their own subpaths, including `eser/cli`,
`eser/bundler`, `eser/codebase`, `eser/workflows` and `eser/kit`. Inventory
all existing exports before moving them. Generate explicit JavaScript and type
entries for every reusable module, including individual lower-level modules.
Keep curated entry points for convenience. Test cases and fixtures stay out
of the tarball. Publish reusable assertions, mocks and fakes.

Use `business/<area>/` for a service and the ports it consumes. Concrete
implementations live in `adapters/<adapter>/`. The caller imports an adapter
and supplies it explicitly. Pure utilities can stay flat. For example,
a consumer imports a provider contract from `eser/ai/business/completion`
and supplies its own implementation in place of `eser/ai/adapters/openai`.

First-party products use the same public paths, contracts and constructors.
Forbid private extension packages, `internal/` trees and repository-only hooks.
Keep business imports independent of adapters. Preserve Laroux's client,
server and bundler boundaries. Guard both runtime and declaration imports.
An external project must be able to implement and exercise a replacement
using only the packed artifact and documented dependencies.

### Dependencies and native delivery

Isolate SDKs and framework dependencies behind the adapters that use them.
Use optional peers where the application supplies a dependency. Specify each
feature's install requirements and test missing dependencies. Subpaths alone
do not reduce the downloaded tarball. Measure packed and installed sizes.

Keep both Go modules and the bridge direction in ADR 0011. Replace platform
npm packages with versioned release assets. Bind exact names, platforms and
digests to the package. Verify signatures against a trusted key and verify
digests before execution. Support prefetch and offline reuse. Library imports
perform no downloads. Decide WASM placement after measuring size and testing
fallback coverage, including unsupported calls. Preserve existing archive
names used by updaters, Homebrew and Nix.

### Migration and release

1. Produce a local candidate alongside the existing distribution. Map old
   specifiers to public paths and provide a repeatable migration tool. Cover
   CLI use through `npx eser`, `npx eser laroux` and `npx eser noskills`.
   Document how users of the standalone commands migrate.
2. Build independent targets concurrently. Pack once after the binary
   manifest is ready. Test that tarball outside the workspace and carry its
   digest into the publish job. Require all checks before publication.
3. Verify the signed assets are available before the single npm write with
   OIDC and provenance. A retry checks the existing version and integrity,
   resumes matching work and stops on a mismatch. Never retag a published
   version. Rehearse failures without writing to public registries.
4. Freeze legacy names at their last supported versions after cutover. Keep
   old installs available. Any deprecation or registry change is an explicit
   release operation. Before publication the old pipeline remains usable.
   After publication ship a corrected version if necessary.

## Consequences

One npm write removes partial publication across modules. GitHub assets and
npm remain separate failure points. A cold native installation needs access
to assets or a prefilled cache. The project assumes responsibility for cache
integrity and offline diagnostics.

A breaking change to any stable path affects the shared major version.
Track the public surface and document experimental and deprecated paths.
A larger download and lost workspace boundaries require size checks and
module-level import validation.

This changes the platform delivery assumed by m-6 and the npm import paths
in decisions 46 and 47. Preserve their bridge and framework constraints.
ADR 0010's persona prerequisites still apply. This migration adds no persona
code and does not change when that work can start.

## Links

- [Architecture rules](../../.agents/skills/architecture-guidelines/references/hexagonal-architecture.md)
- [Blind Guardian service and ports](https://github.com/eser/blind-guardian/blob/2386c08daa08abec62775f5d802fd5084b5b4dd8/pkg/bg/business/updater/service.go)
- [Node and Go](0005-leave-deno-for-node-and-go.md)
- [Laroux](0007-laroux-r1-platform.md)
- [Digital interface](0010-eser-as-a-digital-interface.md)
- [Native function bridge](0011-native-functions-behind-the-bridge.md)
