# Hexagonal Architecture and Public Surface

How packages separate business logic from adapters, how callers compose them, and
how public APIs and request metadata are shaped.

## Contents

- Hexagonal Architecture (Double-Layered)
- Runtime Access Through cross-runtime
- Public API and CLI Surface
- Request-Scoped Metadata Across Boundaries

---

## Hexagonal Architecture (Double-Layered)

Scope: TypeScript and Go modules that interact with external systems.
See go-practices: Hexagonal Layers in Go for Go wiring.

Rule: Put each capability in `business/<area>/`. The code consuming a port owns
its small interface alongside the business rules. Keep business code free of
SDKs, I/O implementations and adapter imports. Pure libraries can stay flat.
Skip separate port directories.

Put concrete implementations in `adapters/<adapter>/`. The caller imports each
adapter explicitly and passes it to the service. Avoid string selectors,
factories that choose adapters and dynamic imports inside a package.

A bundler can expose compilation separately from its framework and CSS plugins.

```text
package/
├── business/
│   └── compilation/
│       ├── mod.ts
│       ├── bundler.ts
│       ├── framework-plugin.ts
│       └── build-cache.ts
├── adapters/
│   ├── react/
│   ├── tailwindcss/
│   └── prebuilt-bundler/
└── mod.ts
```

Correct:

```typescript
import * as bundler from "@scope/bundler/business/compilation";
import * as react from "@scope/bundler/adapters/react";
import * as tailwind from "@scope/bundler/adapters/tailwindcss";
import * as prebuilt from "@scope/bundler/adapters/prebuilt-bundler";

await bundler.bundle(config, {
  framework: react.reactPlugin,
  css: tailwind.tailwindPlugin,
  bundler: new prebuilt.PrebuiltBundler(bundlerConfig),
});
```

Incorrect:

```typescript
await bundle({ framework: "react", css: "tailwindcss" }); // dynamic imports inside

const plugins = await createReactTailwindPlugins(); // hides which adapters load

import type { Plugin } from "./ports/plugin.ts"; // ports separated from their consumer
```

An optional port ships with a noop implementation for callers that do not need the
capability:

```typescript
// business/compilation/framework-plugin.ts
export type FrameworkPlugin = {
  name: string;
  analyzeClientComponents?: (srcDir: string) => Promise<ClientComponent[]>;
};

export const noopPlugin: FrameworkPlugin = {
  name: "noop",
  analyzeClientComponents: () => Promise.resolve([]),
};
```

**Why:** explicit imports keep the dependency graph visible and tree-shakable,
and let a caller swap one adapter without touching the others.

---

## Runtime Access Through cross-runtime

Scope: All TypeScript library code

Rule: Filesystem, process, exec and environment access goes through a runtime
adapter, `@eserstack/standards/cross-runtime`, never Node's `process` or
`node:fs` directly. The runtime is an adapter like any other: tests pass a fake,
and code that needs an API the adapter lacks adds it there instead of calling
the runtime directly. The call-site rules are in javascript-practices:
Cross-Runtime APIs.

Correct:

```typescript
import { runtime } from "@eserstack/standards/cross-runtime";

const content = await runtime.fs.readTextFile(path);
```

Incorrect:

```typescript
import * as fs from "node:fs/promises";

const content = await fs.readFile(path, "utf8"); // ties the library to Node
```

**Why:** the adapter keeps the runtime replaceable in one place, so a later
change of the runtime layer, such as collapsing the adapter into `node:*` and
Web APIs, does not touch the libraries that use it (ADR 0005).

---

## Public API and CLI Surface

Scope: Exported functions and types, CLI commands and flags, config keys,
environment variables

Rule:

- Export each reusable module at a documented entry point, including business
  services, port types, adapters, composition helpers, fakes and test utilities.
  Keep lower-level modules importable alongside curated entry points. Avoid
  `internal/`, private helper packages and privileged hooks.
- Use those public entry points between modules. Public access preserves
  dependency direction. Business imports work without optional adapter SDKs.
- Prove parity in a consumer outside the workspace using the packed library.
  Implement a replacement adapter against the exported port and run the same
  service as a built-in caller. Use only published paths and types. This
  catches missing declarations and aliases that only resolve in the repo.
- The common case works with no configuration. Every option has a default that
  is safe and correct for production.
- A fixed policy value a caller may need to change (a timeout, a size limit, a
  path, a retry count) is a parameter, flag or environment variable with that
  default, not a hardcoded constant.
- Do not add options for hypothetical needs. Each new option names the case that
  requires it; an edge case gets documentation, not a required setting.
- No positional boolean parameters. Use an options object or a string union.
- Defaults come from parameter defaults and noop adapters, not from convenience
  factories.

Correct:

```typescript
export function connect(url: string, options: { timeoutMs?: number } = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
}

render(tree, { mode: "stream" });
```

Incorrect:

```typescript
export function connect(url: string) {
  const timeoutMs = 5000; // caller cannot change it
}

render(tree, true, false); // what are true and false?
```

---

## Request-Scoped Metadata Across Boundaries

Scope: HTTP and RPC servers and clients, daemons, services that call each other

Rule: Metadata that identifies a request (trace and span ids, a request or
correlation id, the authenticated principal) travels with the request's context
(`context.Context` in Go, the request or an explicit context object in
TypeScript), not as extra function parameters. Business inputs and dependencies
never travel that way: inputs are parameters, dependencies come from the
composition root.

- At an entry point, middleware reads incoming metadata or creates it, and
  stores it in the context.
- On every outbound call, the client writes it back out, so logs and traces on
  both sides join up.
- Trace state uses OpenTelemetry propagation (the `traceparent` header), not
  hand-written headers. Other ids use typed accessors owned by one package.
- Logs include these ids (coding-practices: Structured Logging).

**Why:** a request that loses its ids at one hop cannot be followed across the
system, and a dependency hidden in a context is invisible in every signature
that needs it.
