# eserstack

[![npm eser](https://img.shields.io/npm/v/eser)](https://www.npmjs.com/package/eser)
[![codecov](https://codecov.io/gh/eser/stack/branch/main/graph/badge.svg?token=7TIL2XPJB6)](https://codecov.io/gh/eser/stack)
[![Build Pipeline](https://github.com/eser/stack/actions/workflows/build.yml/badge.svg)](https://github.com/eser/stack/actions/workflows/build.yml)

<p align="center">
  <a href="./">
    <img alt="eser stack javascript toolkit" src="./etc/cover.svg" width="849" />
  </a>
</p>

eserstack is eser's personal software workshop — a foundation layer, developer
tools, and product incubator, all built on a single philosophy.

Read the [project philosophy](./PHILOSOPHY.md) and
[skills catalog](docs/agents/skills-catalog.md) for the practices we use
across the project.

## Why eserstack?

Built for developers who:

- **Think in layers** — foundation first, tools on top, products last
- **Believe in explicit constraints** — quality is encoded at the start, not
  gated at the end
- **Want human-in-the-loop AI** — tools that think but don't decide
- **Build to ship** — real products, not perpetual side projects

## Packages

Install `eser` once and import the modules you use. Each module links to
its own README.

```sh
pnpm add eser
```

```ts
import * as functions from "eser/core/functions";
import * as primitives from "eser/core/primitives";

const result = await functions.run(async function* () {
  const user = yield* primitives.results.ok({ id: 1, name: "Ada" });
  return user.name;
});

primitives.results.match(result, {
  ok: (name) => console.log(name),
  fail: (error) => console.error(error),
});
```

### Foundation

| Module                                                                               | Description                                                  |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| [`eser/core/primitives`](pkg/@eserstack/primitives/README.md)                        | Results, options and type guards                             |
| [`eser/core/calendar`](pkg/@eserstack/primitives/README.md#find-the-next-occurrence) | Recurring schedules and working time                         |
| [`eser/core/graphs`](pkg/@eserstack/primitives/README.md#read-a-schedule)            | Task dependencies and critical paths                         |
| [`eser/core/resilience`](pkg/@eserstack/primitives/README.md#set-a-retry-budget)     | Retry delays and budgets                                     |
| [`eser/core/fp`](pkg/@eserstack/fp/README.md)                                        | Functional combinators                                       |
| [`eser/core/di`](pkg/@eserstack/di/README.md)                                        | Dependency injection, registries and scopes                  |
| [`eser/core/standards`](pkg/@eserstack/standards/README.md)                          | Cross-runtime APIs, localization and formatters              |
| [`eser/core/functions`](pkg/@eserstack/functions/README.md)                          | Generator composition, middleware, reactors and effects      |
| [`eser/core/events`](pkg/@eserstack/events/README.md)                                | Publish and subscribe, reconcile snapshots and replay events |

### Libraries

| Module                                                                                | Description                                          |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| [`eser/core/streams`](pkg/@eserstack/streams/README.md)                               | Pipelines, multipart transfers and persistent queues |
| [`eser/core/formats`](pkg/@eserstack/formats/README.md)                               | Conversion between data formats                      |
| [`eser/formats/json`](pkg/@eserstack/formats/README.md#validate-json-before-decoding) | Strict JSON validation                               |
| [`eser/core/parsing`](pkg/@eserstack/parsing/README.md)                               | Tokenizers, lexers and syntax trees                  |
| [`eser/logging`](pkg/@eserstack/logging/README.md)                                    | Hierarchical logging and OpenTelemetry               |
| [`eser/core/http`](pkg/@eserstack/http/README.md)                                     | HTTP middleware, static assets and browser reports   |
| [`eser/core/httpclient`](pkg/@eserstack/httpclient/README.md)                         | HTTP requests, timeouts and retry policies           |
| [`eser/core/webtransport`](pkg/@eserstack/webtransport/README.md)                     | WebTransport sessions and streams                    |
| [`eser/core/crypto`](pkg/@eserstack/crypto/README.md)                                 | Web Crypto utilities                                 |
| [`eser/core/cache`](pkg/@eserstack/cache/README.md)                                   | Cache directories and storage                        |
| [`eser/core/config`](pkg/@eserstack/config/README.md)                                 | Configuration files and environment variables        |
| [`eser/core/runtime`](pkg/@eserstack/app-runtime/README.md)                           | Application lifecycle                                |
| [`eser/core/testing`](pkg/@eserstack/testing/README.md)                               | Test servers, temporary directories and file systems |
| [`eser/core/test-kit/assert`](pkg/@eserstack/test-kit/README.md)                      | Assertions and test doubles                          |
| [`eser/core/collector`](pkg/@eserstack/collector/README.md)                           | Export manifest generation                           |
| [`eser/ajan`](pkg/@eserstack/ajan/README.md)                                          | Native Go and WebAssembly adapters                   |
| [`eser/ai`](pkg/@eserstack/ai/README.md)                                              | Language models and AI providers                     |
| [`eser/ai/agents`](pkg/@eserstack/agents/README.md)                                   | Coding agent discovery and Git safeguards            |
| [`eser/posts`](pkg/@eserstack/posts/README.md)                                        | Social publishing and platform adapters              |

### Tools

| Module                                                 | Description                                               |
| ------------------------------------------------------ | --------------------------------------------------------- |
| [`eser`](pkg/@eserstack/eser-bin/README.md)            | Command-line launcher                                     |
| [`eser/shell`](pkg/@eserstack/shell/README.md)         | Arguments, completions, processes and terminal interfaces |
| [`eser/codebase`](pkg/@eserstack/codebase/README.md)   | Git, package configuration and workspace discovery        |
| [`eser/workflows`](pkg/@eserstack/workflows/README.md) | Event-driven workflows                                    |
| [`eser/kit`](pkg/@eserstack/kit/README.md)             | Project templates and recipes                             |
| [`eser/core/cs`](pkg/@eserstack/cs/README.md)          | Kubernetes ConfigMaps and Secrets                         |
| [`eser/bundler`](pkg/@eserstack/bundler/README.md)     | Bundling and ahead-of-time snapshots                      |
| [`eser/skills`](pkg/@eserstack/directives/README.md)   | Social and engineering practices for people and agents    |

### Products

| Module                                                           | Description                               |
| ---------------------------------------------------------------- | ----------------------------------------- |
| [`eser noskills`](pkg/@eserstack/noskills-bin/README.md)         | AI development orchestrator and dashboard |
| [`eser/noskills`](pkg/@eserstack/noskills-client/README.md)      | Client for the noskills server            |
| [`eser/laroux`](pkg/@eserstack/laroux/README.md)                 | Web framework                             |
| [`eser/laroux/react`](pkg/@eserstack/laroux-react/README.md)     | React integration                         |
| [`eser/laroux/server`](pkg/@eserstack/laroux-server/README.md)   | Server-side rendering                     |
| [`eser/laroux/bundler`](pkg/@eserstack/laroux-bundler/README.md) | Application build pipeline                |
| [`eser laroux`](pkg/@eserstack/laroux-bin/README.md)             | Project CLI                               |

### Go packages

The Go packages live under `github.com/eser/stack/pkg/ajan`.

- **Core** [types](pkg/ajan/types/README.md), [results](pkg/ajan/results/README.md), [functionsfx](pkg/ajan/functionsfx/README.md), [eventfx](pkg/ajan/eventfx/README.md), [streamfx](pkg/ajan/streamfx/README.md), [graphfx](pkg/ajan/graphfx/README.md), [workerfx](pkg/ajan/workerfx/README.md), [clockfx](pkg/ajan/clockfx/README.md)
- **Application services** [aifx](pkg/ajan/aifx/README.md), [configfx](pkg/ajan/configfx/README.md), [i18nfx](pkg/ajan/i18nfx/README.md), [logfx](pkg/ajan/logfx/README.md), [kitfx](pkg/ajan/kitfx/README.md), [noskillsserverfx](pkg/ajan/noskillsserverfx/README.md)
- **HTTP and networking** [httpfx](pkg/ajan/httpfx/README.md), [httpclient](pkg/ajan/httpclient/README.md), [connfx](pkg/ajan/connfx/README.md), [lib/netlib](pkg/ajan/lib/netlib/README.md)
- **Files and formats** [archivefx](pkg/ajan/archivefx/README.md), [fsfx](pkg/ajan/fsfx/README.md), [formatfx](pkg/ajan/formatfx/README.md)
- **CLI and processes** [clifx](pkg/ajan/clifx/README.md), [shellfx](pkg/ajan/shellfx/README.md), [processfx](pkg/ajan/processfx/README.md), [muxfx](pkg/ajan/muxfx/README.md), [lib](pkg/ajan/lib/README.md)

See the [CLI reference](cmd/eser/README.md) for commands and flags.
The [API catalog](docs/api/index.json) maps imports to source files for
editors and agents.

## Skills for people and agents

You can read the [same skills our coding agents use](./.agents/skills/) as
plain Markdown. Open a skill's `SKILL.md` for the short version. Follow its
references for examples and the reasons behind each rule. You can read them
without installing anything or running an agent.

- Planning a change? Start with [workflow practices](./.agents/skills/workflow-practices/SKILL.md).
- Writing a guide? See [documentation conventions](./.agents/skills/documentation-conventions/SKILL.md).
- Building an adapter? Read [how we separate business logic from adapters](./.agents/skills/architecture-guidelines/references/hexagonal-architecture.md).

For community expectations, read the [Code of Conduct](./pkg/@eserstack/directives/01-social.md)
and [how to contribute](./pkg/@eserstack/directives/03-contributing.md).
The [skills catalog](./docs/agents/skills-catalog.md) includes social guides
and engineering practices. In this checkout, run `go run ./cmd/eser skills list`.
You can also run these commands with `npx`.

```sh
npx eser skills list
npx eser skills read open-source
npx eser skills read workflow-practices --view agent
npx eser skills install
npx eser skills install documentation-conventions --dry-run
```

Choose multiple skills with Space and confirm with Enter. Review the plan before
writing to `.agents/skills/`. For automation, pass explicit names and `--yes`.
Local edits are preserved. The [public API](./docs/adr/0013-skills-for-people-and-agents.md)
is available from `eser/skills`.

## noskills

Run `npx eser noskills init` inside a project to configure the orchestrator.
Use `npx eser noskills spec new "description"` to start a specification.
Read [how it works](./pkg/@eserstack/noskills-bin/README-HOW.md).

## laroux

Run `npx eser laroux init my-app` to create a web application.
Inside `my-app`, run `npx eser laroux dev` to start the development server.
Read [how it works](./pkg/@eserstack/laroux/README.md).

## 🚀 Jumpstart

The standalone CLI runs without Node.js. The npm package requires
[Node.js](https://nodejs.org/) 26.9 or later.

### Install the CLI

Run `npx eser --help` to try the CLI. To install it, choose one method.

| Method   | Command                                 |
| -------- | --------------------------------------- |
| npm      | `npm install -g eser`                   |
| Homebrew | `brew install eser/tap/eser`            |
| Nix      | `nix profile install github:eser/stack` |

For a standalone binary, review the installer for your platform before running it.

**[macOS and Linux](etc/scripts/install.sh)**

```sh
curl -fsSL https://raw.githubusercontent.com/eser/stack/main/etc/scripts/install.sh | sh
```

**[Windows PowerShell](etc/scripts/install.ps1)**

```powershell
irm https://raw.githubusercontent.com/eser/stack/main/etc/scripts/install.ps1 | iex
```

### Framework and agent commands

Run `npx eser laroux --help`, `npx eser noskills --help` or
`npx eser posts --help`. Use `npx eser system doctor` to inspect the installation.
See [the CLI guide](cmd/eser/README.md) for platform-specific options.

### Project recipes

Use [eser kit](pkg/@eserstack/kit/README.md) to browse recipes and start a
project.

```sh
eser kit list
eser kit new laroux-app --name my-site
```

To add a recipe to an existing project, run `eser kit add fp-pipe` from
the project directory.

## Contributors

<!-- CONTRIBUTORS:START -->
<table>
  <tr>
    <td align="center"><a href="https://github.com/eser"><img src="https://avatars.githubusercontent.com/u/866558?v=4?s=80" width="80" /><br /><sub>eser</sub></a></td>
    <td align="center"><a href="https://github.com/ayhansipahi"><img src="https://avatars.githubusercontent.com/u/721142?v=4?s=80" width="80" /><br /><sub>ayhansipahi</sub></a></td>
    <td align="center"><a href="https://github.com/wralith"><img src="https://avatars.githubusercontent.com/u/75392169?v=4?s=80" width="80" /><br /><sub>wralith</sub></a></td>
  </tr>
</table>
<!-- CONTRIBUTORS:END -->

## 🙋🏻 FAQ

### Want to report a bug or request a feature?

Read [how to contribute](./pkg/@eserstack/directives/03-contributing.md)
and open an issue on [GitHub](https://github.com/eser/stack/issues).

### Want to contribute?

It is publicly open for any contribution from the community. Bug fixes, new
features and additional components are welcome.

If you're interested in becoming a contributor and enhancing the ecosystem,
please start by reading through our [CONTRIBUTING.md](.github/CONTRIBUTING.md).

If you're not sure where to begin, take a look at the
[issues](https://github.com/eser/stack/issues) labeled `good first issue` and
`help wanted`. Reviewing closed issues can also give you a sense of the types of
contributions we're looking for and you can tackle.

If you're already an experienced OSS contributor, let's take you to the shortest
path: To contribute to the codebase, just fork the repo, push your changes to
your fork, and then submit a pull request.

### Requirements

- Node.js 26.9 or higher (https://nodejs.org/); `.node-version` pins the
  version CI uses
- pnpm 11.18.0 (https://pnpm.io/)
- Go 1.27 or higher (https://go.dev/) for the Go packages and binaries

### Versioning

This project follows [Semantic Versioning](https://semver.org/). For the
versions available, see the
[tags on this repository](https://github.com/eser/stack/tags).

### License

This project is licensed under the Apache 2.0 License. For further details,
please see the [LICENSE](LICENSE) file.

### To support the project...

[Visit my GitHub Sponsors profile at github.com/sponsors/eser](https://github.com/sponsors/eser)
