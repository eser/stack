# eser (Go)

The Go build of the eser CLI (M3-T4, ADR 0005), which every install channel
ships; the npm package `eser` is a launcher of it (`pkg/@eserstack/eser-bin`).
It covers manifest scripts, the workflow runner and the gate (`eser ok`), the
validators, git hooks, release and AI commands of `eser codebase`, its own
install, update and diagnosis, plugin forwarding, `eser codebase dist`, and
`eser kit`, `eser cs` and `eser ai`.

```sh
make build            # bin/eser, with the version from VERSION
bin/eser --help       # built-ins, known plugins, manifest scripts and shortcuts
```

## Commands

Run `eser` or `npx eser` to see the available commands. **Subcommands**
includes `laroux`, `noskills` (alias `nos`) and `posts`. **Shortcuts** lists
the commands you can call without the `system` prefix. For example,
`eser doctor` and `eser system doctor` run the same command.

- `eser web` opens [eser.dev](https://eser.dev) in your default browser.
- `eser <script> [args]` runs a script of `.eser/manifest.yml`, after its
  `depends`, in its `workingDirectory`. The arguments follow the command as
  separate words, and a command that starts with `eser` runs this binary.
- `eser version`, `eser --help`, `eser help <command>`,
  `eser completion bash|zsh|fish`.
- `eser install` copies the binary to `~/.local/bin` (when it exists) or
  `/usr/local/bin`; `eser uninstall` removes it from there.
- `eser system update` (also `eser update`) checks the public GitHub release
  redirect first. The GitHub API fallback uses `GH_TOKEN`, then `GITHUB_TOKEN`,
  when available. Credentials stay on the API request. Rate limit errors
  include a retry time when GitHub supplies one.
- The updater verifies the platform archive against `SHA256SUMS.txt` before
  replacing a writable standalone binary. For npm, npx, Homebrew, Nix, Windows
  and read-only installations it stores a verified CLI under
  `~/.local/share/eser/updates/`, scoped to the resolved executable path.
  The original launcher checks the selected binary's digest on every start
  and uses it only while it is newer. Set `ESER_USE_BUNDLED=1` to run the
  original binary or repair a damaged selection with `eser system update`.
- Updating the CLI leaves package versions, lockfiles and JavaScript commands
  such as `skills` unchanged. Installations sharing an npm cache binary use
  the same selection. A package upgrade that changes the executable path
  starts a new selection. Existing launchers before 6.1.1 need a one-time
  upgrade through their original install method to use this behavior.
- `eser doctor` reports the version, platform, binary, PATH, git, node, pnpm and
  go, the manifest and the git hooks; `--json` prints it as JSON.
- `eser system` holds the same `install`, `uninstall`, `update`, `version` and
  `doctor`, with `completions [--shell bash|zsh|fish]`
  (the shell of `$SHELL` by default) and `info`, which reports the Go runtime,
  the locations, the arguments, how eser was installed and selected
  environment variables (`--json` too).
- `eser ajan version` reports the Go library eser links in.
- Short names: `eser cb` and `eser .` for `eser codebase`, `eser wf` for
  `eser workflows`, `eser nos` for `eser noskills`.

## Workflows and the gate: `eser workflows`

`eser workflows run -e <event>` runs every workflow of `.eser/manifest.yml`
whose `on` lists the event, and `-w <id>` runs one workflow, on
`pkg/ajan/workflowfx` (M3-T7). A step name resolves to a built-in tool
(`shell` and the file tools) or to a codebasefx validator under its
`validate-*` name; a name the Go eser does not know fails the run. Each step is
printed as it ends, in the format of the TypeScript `workflows run`, followed by
`All checks passed!` or the count of failed checks, and the exit code is 1 when
a step fails.

- `--fix` runs each shell step's `fixCommand` and writes the fixes of
  `validate-eof`, `validate-trailing-whitespace`, `validate-bom`,
  `validate-line-endings` and `validate-licenses`; a validator whose fixes
  remove every issue passes. `--dry-run` runs no `fixCommand` and writes no
  file.
- `--group typescript` selects steps with `group: typescript` in their tool
  options, in manifest order. Combine it with `--only` to require both matches.
  An empty selection fails. Omit both flags to run all steps, including those
  without a group.
- `--only <name>` runs only the steps whose tool name or `name` is `<name>`, so
  it selects a validator or a shell step; a filter that selects no step fails
  and lists the steps.
- Arguments after the flags reach the tools as `_args`: the commit-msg hook
  passes the message file with `-- "$1"`. `--changed` limits the validators to
  the files `git diff --name-only HEAD` lists, `--config <dir>` reads another
  manifest, `-v` prints the issues of passing steps and `--json` prints the
  results.
- `eser workflows list` prints the workflows and the registered tools.

The manifest's `ok`, `fix` and `preflight` scripts run
`eser workflows run -e precommit [--fix]` and `-e preflight`, so `eser ok` is
the full gate; the root `package.json` runs it as `go run ./cmd/eser ok`.

## Validators and git hooks

`eser codebase <validator> [--fix]` runs one validator of the gate, such as
`validate-licenses`, with the options of its step in `.eser/manifest.yml`;
`--no-manifest` ignores them, `--root <dir>` validates another directory and
`--exclude <text>` (repeatable) adds a skipped path. Every `validate-*` step of
the manifest is one of these commands.
`eser codebase validate-code-conventions --write-baseline` records the current
violations as the rule's baseline, `.eser/baselines/code-conventions.json`.

| Command                        | Description                                    |
| ------------------------------ | ---------------------------------------------- |
| `validate-eof`                 | Ensure files end with newline                  |
| `validate-trailing-whitespace` | Remove trailing whitespace                     |
| `validate-bom`                 | Remove UTF-8 byte order markers                |
| `validate-line-endings`        | Normalize line endings to LF                   |
| `validate-large-files`         | Detect files exceeding size limit              |
| `validate-case-conflict`       | Detect case-conflicting filenames              |
| `validate-merge-conflict`      | Detect merge conflict markers                  |
| `validate-json`                | Validate JSON syntax                           |
| `validate-toml`                | Validate TOML syntax                           |
| `validate-yaml`                | Validate YAML syntax                           |
| `validate-symlinks`            | Detect broken symlinks                         |
| `validate-shebangs`            | Validate shebang consistency                   |
| `validate-secrets`             | Detect credentials and private keys            |
| `validate-filenames`           | Enforce filename conventions                   |
| `validate-submodules`          | Detect git submodules                          |
| `validate-commit-msg`          | Validate conventional commit format            |
| `validate-docs`                | Validate JSDoc documentation                   |
| `validate-circular-deps`       | Detect circular dependencies                   |
| `validate-export-names`        | Validate export naming conventions             |
| `validate-licenses`            | Validate license headers                       |
| `validate-mod-exports`         | Detect modules no package entry point reaches  |
| `validate-server-loc`          | Fail when a non-test file exceeds a line cap   |
| `validate-error-coverage`      | Check error structs for required fields        |
| `validate-self-imports`        | Detect a package importing its own name        |
| `validate-runtime-js-apis`     | Detect runtime globals outside `runtime`       |
| `validate-code-conventions`    | Enforce namespace imports, `??`, no `export *` |
| `validate-laroux-boundaries`   | Enforce the laroux package import rules        |

A validator takes its options from its step in `.eser/manifest.yml`:

```yaml
stack:
  - javascript
  - golang

workflows:
  - id: default
    on: [precommit, prepush]
    steps:
      # Validation tools with options
      - validate-json:
          exclude:
            - "tsconfig.json"
      - validate-filenames:
          rules:
            - directory: "apps/services/"
              convention: "snake_case"
            - directory: "*"
              convention: "kebab-case"
              exclude:
                - "Makefile"
                - "README.md"
      - validate-secrets:
          allowMissingCredentials: true
      - validate-commit-msg:
          forceScope: true
          allowAsterisk: true
          allowMultipleScopes: true
          types: [ci, chore, docs, feat, fix, perf, refactor, revert, test]

      # Shell commands for external tools
      - shell:
          name: formatter
          command: oxfmt --check
          fixCommand: oxfmt
      - shell:
          name: go-tests
          command: "go test -race ./..."
          workingDirectory: ./apps/services/
          timeout: 300
```

`eser codebase install` writes a `pre-commit`, `commit-msg` or `pre-push` hook
for each event the manifest's workflows run on, into the hooks directory git
reports (`core.hooksPath` included). The hooks run `go run ./cmd/eser` in an
eser/stack checkout and `eser` elsewhere; `--command` sets another command.
A hook eser did not write stays unless `--force`, and `--dry-run` writes
nothing. `uninstall` removes the hooks eser wrote and `status` shows each one.
The hooks carry the marker of the TypeScript `eser codebase install`, so each
updates and removes the other's hooks.

## Release commands

`eser codebase` (alias `cb`) holds the release commands, on
`pkg/ajan/codebasefx`. Each one that changes a remote asks first, or takes
`--yes`; the confirmation reads a line when stdin is not a terminal.

- `release <patch|minor|major|same>` bumps every package, adds the changelog
  section already formatted as oxfmt formats it, commits
  `chore(codebase): release v<version>`, pushes the commit and then pushes the
  `v<version>` tag that starts the release pipeline. It refuses a dirty tree,
  and unpushed commits unless `--yes`. `--dry-run` prints each file it would
  write with the lines it would add and remove.
- `rerelease` deletes the version's tag and pushes it again at HEAD; `unrelease`
  deletes the version's GitHub Release and then its tag, locally and on the
  remote, and keeps the commit.
- `versions [sync|patch|minor|major|<version>]` (alias `version-bump`) shows the
  package versions, or changes them; `--dry-run` prints the edits.
- `changelog-gen` adds the section for the commits since the last tag.
- `gh release-tag`, `gh release-notes [--tag --create --title --repo]` and
  `gh contributors [--columns --readme --commit]` create the release tag, copy a
  version's changelog section to its GitHub Release, and update the contributor
  table of the README. `--create` makes a missing release a draft, which the
  release run publishes once its archives are attached.

## Release builds: `eser codebase dist`

- `eser codebase dist compile [--current-only] [--out dir]` builds `eser`,
  `noskills`, `noskills-server` and the `laroux` forwarding stub
  (`cmd/legacy-forwarder`, decision-9) with `CGO_ENABLED=0` for the five release
  targets and writes `<name>-v<version>-<triple>.tar.gz` (`.zip` on Windows, the
  Rust triples of decision-38) and `SHA256SUMS.txt` to `etc/temp/binaries/`.
  `SOURCE_DATE_EPOCH` sets the time stored in the archives, so a rebuild of a
  commit gives the same bytes. A failed build is reported and the others still
  run; the exit code is 1.
- `eser codebase dist homebrew` reads the release's `SHA256SUMS.txt` and pushes
  the formula of each binary it has archives for to `eser/homebrew-tap` with
  `GH_TOKEN`; the other formulas stay as they are.
- `eser codebase dist nix-hashes` writes `nix/hashes.json`: the version and the
  SRI hash of each archive of `eser` and `noskills-server`, for the binaries the
  release has. A binary the release has no archives of keeps its entry from the
  current file, with the version of the release that had them, so the flake
  still fetches archives that exist. The flake packages exactly the binaries the
  file lists.

Both take `--dry-run` (placeholder hashes for the binaries this release builds;
nothing is pushed or written) and `--sums <file>` (a local `SHA256SUMS.txt`).

- `eser codebase dist npm-binaries [--from dir]` copies `noskills` out of the
  archives in `etc/temp/binaries/` into its npm platform packages,
  `pkg/@eserstack/noskills-<platform>/`, for the targets whose archives exist.
  The `noskills` npm package is the launcher that runs that binary.
- `eser codebase dist nix-vendor-hash [--check]` runs `go mod vendor`, hashes
  the result the way Nix does, and writes it as the `vendorHash` of the flake's
  `noskills` package, which `buildGoModule` builds from source. `--check` only
  compares; the precommit workflow runs it, so a `go.sum` change fails the gate
  until the hash is written.

## Recipes: `eser kit`

`eser kit` adds recipes to a project and starts projects from templates, on
`pkg/ajan/kitfx`. Its flags and output lines match the TypeScript kit, without
the colours. Recipes come from a registry manifest: `--registry` takes a path or
URL, `--local` uses the nearest `.eser/recipes.json` in this directory or a
parent, and the default is the registry of eser/stack on GitHub.

- `add <recipe>` writes the recipe after the recipes it requires, then installs
  its dependencies (`go get`, `npm install`) unless `--no-install`
  or `--dry-run`. `--var key=value` (repeatable) sets a variable, `--cwd` the
  project directory; `--force` overwrites existing files and `--skip-existing`
  leaves them, and without either an existing file is skipped with a warning.
  `--verbose` prints a line for each file.
- `list` prints the recipes by scale; `--language`, `--scale` and `--tag` filter
  them and `--json` prints the registry as JSON.
- `new <template>` (alias `create`) creates the `--name` directory (the template
  name by default) from a `project` recipe and overwrites what is there.
  `clone <specifier> [target-dir]` reads `recipe.json` (or `--recipe`) from
  `owner/repo[#ref]` or `gh:owner/repo/sub/path[#ref]`, and copies the whole
  repository or subpath from its tarball when there is none; `--name` (`-p`)
  names the target directory. The tarball is limited by `--max-bytes` and
  `--max-entries`, or `ESER_KIT_MAX_BYTES` and `ESER_KIT_MAX_ENTRIES`. Both take
  `--var`, `--no-post-install`, and `-i/--interactive` to ask for variables
  without a value; on a terminal they ask unless `--no-interactive`.
- `update <recipe>` writes the recipe's files again over the existing ones;
  `--dry-run` and `--verbose` work as for `add`.

A recipe's post-install commands run after its files are written, in the project
directory; the first one that fails stops the command.

## Kubernetes config: `eser cs`

`eser cs generate <cm|configmap|secret>/<name>` prints a ConfigMap or Secret
built from the `.env` files; `eser cs sync <resource>` reads the resource's keys
with `kubectl` and prints the `kubectl patch` command that sets them from the
environment (`-s` prints the patch only). The flags are
`-e/--env`, `-n/--namespace`, `-o/--output yaml|json` (generate defaults to
YAML, sync to JSON).

Both read the files of the environment in order, a later file replacing an
earlier value: `.env`, `.env.<env>`, `.env.local` (not for `test`) and
`.env.<env>.local`. The environment name comes from `-e`, then `ENV`, `APP_ENV`,
`NODE_ENV`, then `development`. `sync` also reads the process
environment, which replaces the files; `generate` does not. A resource key the
environment does not define is left out of the patch, with a warning on stderr.
A YAML manifest is one document, and data keys are sorted.

## AI providers: `eser ai`

`eser ai ask "prompt"` streams the answer of an AI provider, on `pkg/ajan/aifx`.
`-p/--provider` takes a name or alias (`cc` claude-code, `ol` ollama, `oc`
opencode, `kr` kiro, `ant` anthropic, `oai` openai, `gem` gemini, `vtx`
vertexai); without it the first available provider is used, in the order claude,
ollama on `localhost:11434`, opencode, then an Anthropic or OpenAI credential.
`-m/--model`, `--max-tokens n` and `--effort low|medium|high|xhigh|max` set the
request; `-v/--verbose` logs each step to stderr. `--json` waits for the whole
answer and prints the result in the shape of the TypeScript
`GenerateTextResult`. Ctrl-C stops the request and exits with code 130. The
answer is written as it arrives.

`eser ai list` prints each provider and whether it is available; `--json` prints
the list.

`eser codebase commitmsg` sends the staged diff, or the unstaged one when
nothing is staged, to Claude Code when `claude` is on PATH and to the Anthropic
API otherwise, and prints the conventional-commit line it answers with, a
`git commit -m` command and a `pbcopy` command. A refusal fails instead of
becoming the message.

## Preview a directory

Run `eser laroux dev [directory]` to preview a folder on port 8000.
The [Laroux CLI guide](../../pkg/@eserstack/laroux-bin/README.md) explains
when the Go server hands the port to the framework and how to stay in
static mode.

## Plugin forwarding

Any other `eser <name> [args]` runs, in this order (decision-10):

1. `eser-<name>` on PATH;
2. for `laroux`, `noskills` and `posts`, the bins `laroux`, `noskills` and
   `eser-posts`, on PATH and then in each directory of `ESER_PLUGIN_PATH`, which
   the npm launcher sets;
3. `npx --yes laroux@<version>`, `npx --yes noskills@<version>` or
   `npx --yes --package @eserstack/posts@<version> eser-posts`, when npx is on
   PATH;
4. otherwise a message naming the `npm install -g` command.

The exit code of the plugin is the exit code of eser.
