# Migrate from scoped packages to `eser`

Install `eser` with your package manager. Keep the old dependencies until the
converted code passes your test suite. Use the [workspace import map](../api/imports.md)
to translate entry points. A workspace name identifies source code and does
not imply that every entry existed in v5.

| Old import                | New import             |
| ------------------------- | ---------------------- |
| `@eserstack/functions`    | `eser/core/functions`  |
| `@eserstack/primitives`   | `eser/core/primitives` |
| `@eserstack/streams`      | `eser/core/streams`    |
| `@eserstack/posts/domain` | `eser/posts/business`  |
| `@eserstack/ajan`         | `eser/ajan`            |

Keep namespace imports. Try the [Result example](../examples/typescript/start.ts)
before converting a chain of calls. Check your installed package for an export
before adopting an API from this checkout.

```sh
node --input-type=module -e 'console.log(import.meta.resolve("eser/core/functions"))'
```

Update scripts to use `npx eser laroux`, `npx eser noskills` and `npx eser posts`.
Review optional peers for the adapters you select. Keep the lockfile and
test a clean install with the old packages removed. For offline use,
prepare the matching [binary assets](../agents/native-assets.md) before disconnecting.
See the [maintainer rehearsal](../agents/eser-migration.md) for package limits.
