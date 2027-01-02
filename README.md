# eserstack

Use one npm package for the CLI, TypeScript libraries and the Ajan bridge.
Start with [the task guide](docs/README.md) or search the
[API catalog](docs/api/index.json). The catalog describes this checkout.
Check the exports of your installed version before using a new API.

## Install eser 6

Install with `pnpm add eser`. Try the CLI with `npx eser --help`, open the
website with `npx eser web` or read a skill with `npx eser skills read workflow-practices`.

| I want to                            | Start here                                                  |
| ------------------------------------ | ----------------------------------------------------------- |
| Move a project from v5               | [Migration and import map](docs/migration/v5-to-v6.md)      |
| Plan shifts or dependent jobs        | [Working hours and critical paths](docs/guides/planning.md) |
| Resume a transfer or recover a queue | [Transfers](docs/guides/transfers.md)                       |
| Choose JavaScript, native or WASM    | [Runtime support](docs/runtime-support.md)                  |
| Supply my own implementation         | [Extension points](docs/extending-eser.md)                  |
| Use Go packages directly             | [Go examples](docs/guides/go.md)                            |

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
With eser 6 installed, try these commands.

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

## Why eserstack?

Built for developers who:

- **Think in layers** — foundation first, tools on top, products last
- **Believe in explicit constraints** — quality is encoded at the start, not
  gated at the end
- **Want human-in-the-loop AI** — tools that think but don't decide
- **Build to ship** — real products, not perpetual side projects

## Libraries and tools

Find imports by task in the [documentation index](docs/README.md).
Use the [workspace map](docs/api/imports.md) when reading source examples
that import sibling packages by their workspace names.

- Compose a computation with `eser/core/functions` and `eser/core/primitives`.
- Connect producers and consumers with `eser/core/streams` and `eser/core/events`.
- Read project metadata with `eser/codebase` and run automation with `eser/workflows`.
- Build a web application with [Laroux](pkg/@eserstack/laroux/README.md).
- Inspect the [CLI command tree](cmd/eser/README.md) or run `npx eser skills list`.

## noskills

Run `npx eser noskills init` inside a project to configure the orchestrator.
Use `npx eser noskills spec new "description"` to start a specification.
Read [how it works](./pkg/@eserstack/noskills-bin/README-HOW.md).

## 🚀 Jumpstart

The install script, Homebrew and Nix install Go binaries that need no other
runtime. The npm package needs [Node.js](https://nodejs.org/) 26.9 or later.

### Install the CLI

```bash
# macOS / Linux — install script
curl -fsSL https://raw.githubusercontent.com/eser/stack/main/etc/scripts/install.sh | sh
# Downloads the eser binary to ~/.local/bin. Inspect the script before running:
# https://raw.githubusercontent.com/eser/stack/main/etc/scripts/install.sh
# A specific release instead of the latest one:
curl -fsSL https://raw.githubusercontent.com/eser/stack/main/etc/scripts/install.sh | ESER_INSTALL_VERSION=4.5.2 sh

# Windows (PowerShell); set $env:VERSION = "4.5.2" first for a specific release
irm https://raw.githubusercontent.com/eser/stack/main/etc/scripts/install.ps1 | iex

# Homebrew
brew install eser/tap/eser

# Nix
nix run github:eser/stack

# npm / npx
npm install -g eser
# or: npx eser <command>
```

### Framework and agent commands

Run `npx eser laroux --help`, `npx eser noskills --help` or
`npx eser posts --help`. Use `npx eser system doctor` to inspect the installation.
See [the CLI guide](cmd/eser/README.md) for platform-specific options.

### Browse available recipes

```bash
$ eser kit list

PROJECTS
  library-pkg          Workspace library package with tests and README
  laroux-app           Laroux.js web application with SSR and React
  go-service           Go microservice with hexagonal architecture
  ...

UTILITIES
  fp-pipe              Functional pipe and compose utilities
  ajan-httpfx          Ajan HTTP server framework
  ...
```

### Create a new project

```bash
$ eser kit new laroux-app --name my-site

✓ Created my-site with 13 file(s)
```

### Add a recipe to an existing project

```bash
$ eser kit add fp-pipe

✓ Added 1 file(s) from fp-pipe
  → lib/fp/pipe.ts
```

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
