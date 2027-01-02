# Find an Eser API

Choose a task, run its example, then follow the source link for the exact types.
These pages describe the repository checkout. An installed release may have fewer exports.

| Task                                             | Entry point                         | Guide                                       | Runnable example                              |
| ------------------------------------------------ | ----------------------------------- | ------------------------------------------- | --------------------------------------------- |
| Migrate a v5 import                              | `eser`                              | [Migration](migration/v5-to-v6.md)          | [First import](examples/typescript/start.ts)  |
| Find public workspace packages                   | `eser/codebase/workspace-discovery` | [Workspace discovery](guides/workspaces.md) | [Workspace](examples/typescript/workspace.ts) |
| Reject duplicate JSON keys and budget retries    | `eser/formats/json`                 | [Validation](guides/validation.md)          | [Ajan](examples/typescript/bridge.ts)         |
| Count working minutes and plan dependencies      | `eser/core/graphs`                  | [Planning](guides/planning.md)              | [Schedule](examples/typescript/planning.ts)   |
| Resume an upload and persist pending work        | `eser/core/streams`                 | [Transfers](guides/transfers.md)            | [Transfer](examples/typescript/transfers.ts)  |
| Reconcile changes and replay a projection        | `eser/core/events`                  | [Events](guides/events.md)                  | [Projection](examples/typescript/events.ts)   |
| Run ordered effects with two clocks              | `eser/core/functions`               | [Effects](guides/events.md)                 | [Reactor](examples/typescript/reactor.ts)     |
| Retry an HTTP request or serve compressed assets | `eser/core/httpclient`              | [HTTP](guides/http.md)                      | [HTTP policies](examples/typescript/http.ts)  |
| Choose native or WASM                            | `eser/ajan`                         | [Runtime support](runtime-support.md)       | [Bridge](examples/typescript/bridge.ts)       |
| Write a custom implementation                    | `eser/core/calendar`                | [Extension points](extending-eser.md)       | [Adapter](examples/typescript/adapter.ts)     |
| Use Ajan from Go                                 | `github.com/eser/stack/pkg/ajan`    | [Go packages](guides/go.md)                 | [Go examples](examples/go/planning_test.go)   |

## Run an example

Copy the linked TypeScript file into an ESM consumer with a matching build of
`eser`. Run it with Node 26.9 or later, for example `node planning.ts`.
The bridge and workspace examples need matching [assets](agents/native-assets.md) and
`node --experimental-ffi`. Run `workspace.ts` from a workspace with at least one
public member. From a checkout, use `pnpm preflight`
to exercise the examples against the packed candidate.

Run the Go example with `go test ./docs/examples/go` from the repository root.

## Search from an agent

Read [index.json](api/index.json) first. Its paths are repository-relative.
Use `tasks` to select an example, `modules` for TypeScript source files,
`goPackages` for Go source directories and `bindings` for WASM support.
Check [runtime support](runtime-support.md) before selecting a backend.
The [import map](api/imports.md) lists explicit workspace entry points.
The [skills catalog](agents/skills-catalog.md) describes the separate
human and agent views of project practices.

For example, look up a module in the checkout with jq.

```sh
jq '.modules["eser/core/graphs"]' docs/api/index.json
jq '.goPackages["github.com/eser/stack/pkg/ajan/graphfx"]' docs/api/index.json
```
