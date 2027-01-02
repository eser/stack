# ⚡ [eser](./)

The `eser` command, published to npm as the package `eser`: Eser's
swiss-army-knife tooling for the terminal. It runs the workflows and validators
of a repository's `.eser/manifest.yml` (`eser ok`), its scripts, recipes
(`eser kit`), release commands (`eser codebase`) and AI prompts (`eser ai`),
and hands `eser noskills`, `eser laroux` and `eser posts` to their own
commands. [cmd/eser](../../../cmd/eser/README.md) lists every command.

```bash
npm install -g eser
eser --help
```

`npx eser <command>` works too.

The launcher downloads the matching Go binary on first use. It verifies
the binary against the signed asset manifest and reuses the verified copy
on later runs. Use `npx eser prefetch eser` before going offline.

See [installation options](../../../README.md#install-the-cli) for standalone
binaries and [CLI commands](../../../cmd/eser/README.md) for updates.

## 🔗 Links

- [cmd/eser](../../../cmd/eser/README.md): the Go eser CLI and its commands
- [noskills](../noskills-bin/README.md): the `eser noskills` command
- [eser/stack on GitHub](https://github.com/eser/stack)
