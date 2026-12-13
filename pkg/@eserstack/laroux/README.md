# 🌐 [@eserstack/laroux](./)

> **Note:** JSR is frozen at 4.5.x. From 5.0.0, `@eserstack/laroux` is published
> on npm under the same name (`pnpm add @eserstack/laroux`); the JSR versions
> stay available but get no updates.

> **eserstack Product-Candidate** — framework-agnostic web core ·
> [eser/stack](https://github.com/eser/stack) **Install:**
> `pnpm add @eserstack/laroux`

Framework-agnostic core utilities for **Laroux.js** — a full-stack web framework
built on React Server Components. This package provides the shared logic used
across the Laroux ecosystem without any runtime or framework dependencies.

## 🚀 Quick Start

```typescript
import * as laroux from "@eserstack/laroux";

// Navigation analysis: should the client-side router handle this click?
const analysis = laroux.analyzeNavigation("/about", {
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
});
// { shouldHandle: true }

// Route matching
const params = laroux.matchRoute("/users/123", {
  path: "/users/[id]",
  component: null,
});
console.log(params); // { id: "123" }

// Check if URL is external
laroux.isExternalUrl("https://other.com"); // true
```

## 🛠 Features

- **Navigation** — URL analysis, link configuration, modifier key detection
- **Routing** — Path matching, normalization, API route definitions
- **Image Optimization** — Responsive images, format detection, srcset building
- **Configuration** — Default configs for SSR, builds, server, and more
- **Browser shims**: a browser logger that client bundles use in place of
  `@eserstack/logging`
- **Chunk manifest**: the build output format the bundler, the server and the
  client share
- **RSC transforms** (`@eserstack/laroux/rsc/transforms`, experimental): the
  "use client", "use server", island and Defer transforms of laroux R1
- **Request guard** (`@eserstack/laroux/guard`, experimental): the Fetch
  Metadata and Origin rules of laroux R1's endpoints

## 📦 Laroux Ecosystem

`@eserstack/laroux` is the core package in a family of four:

| Package                       | Purpose                                               |
| ----------------------------- | ----------------------------------------------------- |
| **@eserstack/laroux**         | Framework-agnostic core (this package)                |
| **@eserstack/laroux-server**  | HTTP server, SSR, and React Server Components runtime |
| **@eserstack/laroux-react**   | React client runtime, hydration, and protocol         |
| **@eserstack/laroux-bundler** | Build tooling, CSS, Tailwind, and asset processing    |

## 📋 Modules

### Navigation

Client-side navigation utilities for SPA-style routing.

```typescript
import * as laroux from "@eserstack/laroux";

// Build link configuration
const link = laroux.buildLinkConfig({ href: "/dashboard" });
// { href: "/dashboard", replace: false, scroll: true }

// Analyze navigation intent from the click's modifier keys
const nav = laroux.analyzeNavigation("https://other.com", {
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
});
// { shouldHandle: false, reason: "external" }

// Check URL types
laroux.isExternalUrl("https://other.com"); // true
laroux.isSpecialProtocol("mailto:user@example.com"); // true
```

The router handles relative links only. A click with a modifier key held, a hash
link and every link that names a scheme or another host are left to the browser:
`mailto:` and `tel:` with their own reason, and `http(s)`, protocol-relative
(`//cdn.example.com`) and any other scheme (`ftp:`, `javascript:`, `data:`) as
`"external"`.

### Router

URL pattern matching and API route handling.

Patterns use `[param]` for one segment and `[...param]` for the rest of the
path. Pass the pathname as the URL has it (`URL.pathname`, percent-encoded): the
parameters come back decoded, and a segment with a malformed escape such as
`100%` keeps its raw form. A decoded value can hold `/` or `..`, so validate it
before it goes into a file path or a query. A catch-all matches zero or more
segments, its bare prefix included: `/docs/[...path]` matches `/docs` and
`/docs/` with `path: []`, so a path and its `normalizePath()` form reach the
same route. laroux-server matches pages and `route.ts` API routes this way.

```typescript
import * as laroux from "@eserstack/laroux";

const routes: laroux.RouteDefinition[] = [
  { path: "/users/[id]", component: null },
  { path: "/docs/[...path]", component: null },
];

// Match one route and read its parameters
const params = laroux.matchRoute("/users/123", routes[0]!);
// { id: "123" }

// Parameters come back decoded
laroux.matchRoute("/users/jane%20doe", routes[0]!);
// { id: "jane doe" }

// Find the first matching route in a set (order from specific to general)
const match = laroux.findMatchingRoute("/docs/guide/intro", routes);
// { route: routes[1], params: { path: ["guide", "intro"] } }

// A catch-all also matches its bare prefix
laroux.findMatchingRoute("/docs", routes);
// { route: routes[1], params: { path: [] } }

// Normalize paths
laroux.normalizePath("stories/hello/"); // "/stories/hello"

// Create HTTP responses
laroux.jsonResponse({ ok: true }); // 200 Response with a JSON body
laroux.jsonResponse({ id: 7 }, { status: 201, headers: new Headers() }); // init passes through
laroux.errorResponse("Not found", 404); // {"error":"Not found"} with status 404
laroux.HttpError.notFound(); // {"error":"Not Found"} with status 404
```

Pages and layouts receive the request they render for as their `request` prop, a
`PageRequest`: `cookies` (a `ReadonlyMap` of the decoded cookie values), `host`
(the Host header or `null`) and `locale` (the page URL's `locale` parameter or
`null`). `PageProps` and `LayoutProps` type the props, and `parseCookieHeader()`
is the parser behind `cookies`:

```typescript
import * as laroux from "@eserstack/laroux";

export function greeting(props: laroux.PageProps): string {
  const name = props.request.cookies.get("display_name");
  return name === undefined ? "Welcome" : `Welcome back, ${name}`;
}

laroux.parseCookieHeader('theme=dark; note="hello%20world"');
// Map { "theme" => "dark", "note" => "hello world" }
```

The request reaches only server components. Pass a client component the values
it renders, never `request` or a cookie: client component props are sent to the
browser, HttpOnly cookies included.

### Image

Responsive image utilities for optimized delivery.

```typescript
import * as laroux from "@eserstack/laroux";

// Build image attributes
const attrs = laroux.buildImageAttributes({
  src: "/images/hero.jpg",
  width: 800,
  height: 600,
  alt: "Hero image",
});

// Generate srcset for responsive images
const srcSet = laroux.inferSrcSet("/images/photo.jpg", [400, 800, 1200]);
// "/images/photo-400w.jpg 400w, /images/photo-800w.jpg 800w, ..."

// Parse image source: the extension comes from the file name only
const { basePath, ext } = laroux.parseImageSrc("/images/photo.jpg");
// { basePath: "/images/photo", ext: "jpg" }
laroux.parseImageSrc("https://img.example.com/avatar");
// { basePath: "https://img.example.com/avatar", ext: "" }

// Build picture element sources, AVIF first
const sources = laroux.buildPictureSources({
  basePath,
  ext,
  formats: ["avif", "webp"],
  srcSet,
  sizes: "100vw",
});

// Blur placeholder styles, only for a "blur" placeholder with a data URL
const blurDataURL = "data:image/webp;base64,UklGRhQAAABXRUJQ";
laroux.shouldShowPlaceholder("blur", blurDataURL); // true
laroux.shouldShowPlaceholder("blur", ""); // false
const styles = laroux.buildPlaceholderStyles("blur", blurDataURL);
// { backgroundImage: 'url("data:image/webp;base64,UklGRhQAAABXRUJQ")', backgroundSize: "cover", backgroundPosition: "center" }
```

`buildPictureSources()` takes one options object, so the optional `srcSet` and
`sizes` strings cannot be swapped by position. When `srcSet` is absent, each
format's srcset is inferred from `basePath`.

### Configuration

Default configuration values for Laroux applications.

```typescript
import * as laroux from "@eserstack/laroux";

// Access default configurations
const serverConfig = laroux.DEFAULT_SERVER;
const buildConfig = laroux.DEFAULT_BUILD;
const ssrConfig = laroux.DEFAULT_SSR;
const imageConfig = laroux.DEFAULT_IMAGES;
```

`DEFAULT_BROWSER_SHIMS` lists the modules that client bundles replace, in
development and production builds alike. `@eserstack/logging` writes through a
native library a browser cannot load, so it becomes a browser logger with the
same API: `logger.getLogger(category)` returns a logger with `trace()` through
`emergency()`, `log()`, `with()` and `getChild()`, records at `Warning` and
above go to the browser console, and `config.configure()` takes the package's
options to change the level or send records to other sinks. Its `context`,
`sinks`, `filters`, `formatters` and `tracer` modules are not part of the shim.
`node:process` becomes a minimal `process.env`. Client code logs the way server
code does:

```typescript
import * as logging from "@eserstack/logging";

const logger = logging.logger.getLogger(["app", "checkout"]);

export async function reportSlowPayment(orderId: string): Promise<void> {
  // In the browser: console.warn("[app.checkout] payment took longer than a second", { orderId })
  await logger.with({ orderId }).warn("payment took longer than a second");
}
```

### Chunk Manifest

`ChunkManifest`, `ComponentChunkInfo` and `FileInfo` describe a client build:
laroux-bundler writes the manifest to `dist/client/manifest.json`, laroux-server
puts it into the page as `globalThis.__CHUNK_MANIFEST__`, and the laroux-react
client reads it to load client components. The types live in this package so the
three share the format without depending on each other.

```typescript
import * as laroux from "@eserstack/laroux";

// The chunk files a client component needs, main chunk first
export function chunksOf(
  manifest: laroux.ChunkManifest,
  componentPath: string,
): string[] {
  const info = manifest.chunks[componentPath];
  return info === undefined ? [] : [info.main, ...info.deps];
}
```

### RSC Transforms

> **Experimental.** laroux R1 is built on this entry, and its API may change in
> a minor release until R1 ships. It is framework-internal: laroux-server's
> build calls it, and apps do not import it.

`@eserstack/laroux/rsc/transforms` turns the modules of an app into the forms
each build graph needs, on top of the transforms of `@vitejs/plugin-rsc`. Each
transform takes a module whose TypeScript and JSX are already lowered, the
ESTree program parsed from it, and the names and resolvers it needs, and
returns the new code; it reads no files and resolves nothing itself.

| Transform                        | Graph       | What it does                                                             |
| -------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `transformServerModule`          | rsc         | Registers every export of a "use server" module with its id              |
| `transformServerReferenceStubs`  | client, ssr | Turns those exports into `createServerReference` stubs with the same ids |
| `transformInlineServerFunctions` | rsc         | Hoists inline "use server" functions and seals what they capture         |
| `transformClientModule`          | rsc         | Turns a "use client" module into client reference proxies                |
| `transformIslandAliases`         | rsc         | Defers the client children of an Island that is not `load()`             |
| `transformDeferRegistrations`    | rsc         | Registers each Defer child as a server island                            |
| `checkModuleImports`             | all         | Reports imports a graph must not have                                    |

```typescript
import * as rolldownUtils from "rolldown/utils";
import * as transforms from "@eserstack/laroux/rsc/transforms";

const path = "/app/actions.ts";
const source = '"use server";\nexport async function save() {}\n';
const code = rolldownUtils.transformSync(path, source).code;
const program = rolldownUtils.parseSync("actions.js", code)
  .program as unknown as transforms.Program;
const module = { code, program, path };

const ids = {
  root: "/app",
  salt: transforms.resolveIdSalt({ packageName: "my-app" }),
};

transforms.analyzeModule(module); // { directive: "use server", ... }

const server = await transforms.transformServerModule(module, {
  ids,
  register: {
    module: "@eserstack/laroux/rsc/flight-node",
    name: "registerServerFunction",
  },
});

const browser = await transforms.transformServerReferenceStubs(module, {
  ids,
  createServerReference: {
    module: "@vitejs/plugin-rsc/vendor/react-server-dom/client.browser",
    name: "createServerReference",
  },
  callServer: { module: "@eserstack/laroux/browser", name: "callServer" },
});
// server.references and browser.references hold the same ids
```

Ids follow doc-3 section 6.1: `deriveId` hashes the kind, the salt, the
module's path relative to the root (`<package>/<path>` inside
`node_modules`) and the export name, and puts the flags byte first. The
client-visible options of `defineAction` and `defineQuery` (`concurrency`,
`bound`, `state`, `usesPrevState`, `accept`) set that byte, so they must be
literals, and changing one changes the id. An inline function's id hashes
`$$inline:<enclosing export>:<name>`, so inserting another inline function
keeps it. An anonymous inline function has no name to hash and uses its
position among the module's hoisted functions instead: its id shifts when a
function above it is added or removed, and the transform returns an
`ANONYMOUS_INLINE_ID` warning for it.

`transformIslandAliases` rewrites the direct client children of an Island
whose `when` is not statically `load()`, and of every ClientOnly, to alias
references the browser holds until the island opens, and passes their ids in
the Island's `$$larouxAliases` prop. A component passed as a prop value is not
a child and loads with the page; one the resolver cannot find loads with the
page too, with an `ISLAND_ALIAS_UNRESOLVED` warning.

A build error is a `TransformError` with a `code`, the module path and the
offset: `export *` in a directive module, a server function export that is not
an async function, a non-literal client-visible option, an inline "use server"
in a "use client" module, a Defer child that is not one exported server
component or has children or element props, and the import errors of
`checkModuleImports`.

### RSC Runtime

> **Experimental.** laroux R1 is built on this entry, and its API may change in
> a minor release until R1 ships. It is framework-internal: the rsc entry that
> laroux-server generates imports it, and apps do not.

`@eserstack/laroux/rsc` is what the rsc graph runs for server functions: the
reference table, action dispatch, the response envelope, the keyring and
sealing, the request store, the host port types and the startup checks. The
Flight runtime is the copy of React's `react-server-dom` that
`@vitejs/plugin-rsc` vendors, so no webpack package is installed and rolldown
bundles the graph. `@eserstack/laroux/rsc/flight-node` and
`@eserstack/laroux/rsc/flight-edge` export it for Node and for Workers; both
need the `react-server` condition, and `@eserstack/laroux/rsc` itself loads
without it. `react` and `react-dom` are peers on `~19.3.1`, the version the
vendored Flight runtime is built for.

A generated rsc entry wires it up like this sketch, in which `./manifests.ts`
stands for what the build and startup provide (the reference table entries,
the binding manifest, the client manifest, the page renderer and the
`x-laroux-build` value):

```typescript
import * as flight from "@eserstack/laroux/rsc/flight-node";
import * as guard from "@eserstack/laroux/guard";
import * as rsc from "@eserstack/laroux/rsc";
import * as manifests from "./manifests.ts";

const store = rsc.registerRequestStore("rsc");

const runtime = rsc.createRscRuntime({
  flight: flight.flightServer,
  references: rsc.createReferenceTable(manifests.serverReferences),
  bindings: manifests.bindings,
  clientManifest: manifests.clientManifest,
  guard: guard.createActionGuard(
    { canonicalOrigin: "https://example.com" },
    { build: manifests.buildHeader },
  ),
});

export const handle = (request: Request, host: rsc.HostContext) => {
  const path = new URL(request.url).pathname.replace(/\/_\.rsc$/, "");
  const state = rsc.createRequestState({
    request,
    host,
    pagePath: path === "" ? "/" : path,
  });

  return store.run(state, () =>
    runtime.dispatchAction({
      route: { path: state.pagePath, segments: ["/"] },
      renderTree: (url) => manifests.renderPage(url),
    }),
  );
};
```

The generated entry also gives Flight `runtime.require` and
`runtime.loadChunk` as `__webpack_require__` and `__webpack_chunk_load__`
through the bundler's define and inject.

Dispatch checks the action id before it reads the body: a malformed id gets
400, an id the build does not know gets 409 with `x-laroux-action-unknown: 1`,
and a known id outside the route's binding gets 404. The server manifest
throws for any key that is not a well-formed id in the table, and the require
answers a module that holds only the registered export, so `<id>#<export>`,
`<id>#*` and prototype keys never reach a module. Then the guard, the
segments' `onAction` hooks and the action's pre middleware run, the body is
read under its cap (413 above it), and `decodeReply` or `decodeAction`
decodes it.

Every call from the client passes through a handler wrapper. For an action
whose id has the sealed-bound flag, the wrapper opens the first argument
before anything else runs, so a plaintext or forged bound argument fails with
400 on a JS call, inside another call's arguments (`$h`) and in a no-JS form
(`$ACTION_REF_`). An expired seal, or one whose kid the keyring no longer
lists, gets 409 with `x-laroux-seal` so the page reloads once. In state mode
without `usesPrevState`, prevState is a frozen marker (`OPAQUE_PREV_STATE`)
instead of the value the client sent, and `$ACTION_` fields leave FormData
arguments. Input validation, post middleware, the handler and output
validation run after that.

A JS call answers with one Flight envelope, `{ v: 1, ok, data | error, tree?,
redirect?, invalidate? }`. A serial action that refreshed, revalidated,
changed a cookie or redirected in process gets the new tree; a parallel
action never does, and its changes come back as `invalidate`. Expected action
errors keep their code and message; any other error becomes
`INTERNAL_SERVER_ERROR` with a digest, and its message stays in the server
log. A Response an action returns is passed through with `nosniff` and
without its Set-Cookie headers.

The keyring reads `LAROUX_KEYS="kid1:base64key,kid2:base64key"` (the first key
seals, the others still open) or `LAROUX_SECRET`, from the env the host
passes. Each purpose (`bound`, `flash`, `island-sign`, `island-seal`,
`session`) gets its own HKDF-SHA256 subkey, so a value sealed for one purpose
never opens as another. Seals are AES-256-GCM, `<kid>.<exp>.<iv+ciphertext>`,
with the kid and expiry in the additional data; MACs are HMAC-SHA-256 checked
by WebCrypto. A kid is 1 to 32 characters of `A-Za-z0-9_-`, a key is
canonical base64 of at least 32 bytes, and errors name the kid, never the
key.

```typescript
import * as rsc from "@eserstack/laroux/rsc";

// Runs once per process, or on the first request on Workers.
export const checkStartup = (
  env: Readonly<Record<string, string | undefined>>,
  buildKeysJson: string,
  versions: rsc.ReactVersions,
): rsc.Keyring | null => {
  const keyring = rsc.keyringFromEnv(env, { mode: "production" });

  rsc.assertKeyringReady({
    keyring,
    required: true,
    buildKids: rsc.parseBuildKeys(buildKeysJson),
  });
  rsc.assertReactVersions(versions);

  return keyring;
};
```

`buildKeysJson` is the text of `dist/server/laroux-build-keys.json`. Startup
refuses to serve when the build needs keys and none are set, when the build
sealed output with a kid the keyring lacks, and when react, react-dom and the
Flight runtime report different versions or a version below 19.3.1.
`readFlightVersion` reads the Flight version at build time, since the
self-contained dist has no node_modules to read it from.

`registerRequestStore` registers the store of the `rsc` or `ssr` graph under
`Symbol.for("laroux.requestStore:<env>")`. A second registration in the same
graph throws a `StartupError`, which is how a doubled install of laroux shows
up; the rsc and ssr graphs each register one.

### Request Guard

> **Experimental.** laroux R1 is built on this entry, and its API may change in
> a minor release until R1 ships.

`@eserstack/laroux/guard` decides whether an endpoint may serve a request. It
reads the method, the Fetch Metadata headers (`Sec-Fetch-Site`,
`Sec-Fetch-Mode`, `Sec-Fetch-Dest`), `Origin` and the content type, never the
body. It holds no state and imports nothing, so dispatch and laroux-server's
runtime call the same rules. Dispatch runs it after the action id checks and
before the `onAction` hooks.

```typescript
import * as guard from "@eserstack/laroux/guard";

export const check = (request: Request, actionId: string) => {
  const decision = guard.guardActionRequest(
    request,
    { canonicalOrigin: "https://example.com" },
    "rsc",
    { headerless: "reject", actionId },
  );

  // { ok: true }, or { ok: false, status, code, reason }: a 400, 403, 404 or
  // 415 with its client code and the rule that refused the request.
  return decision;
};
```

`createActionGuard(policy, { build, dev })` turns it into the `guard` option
of `createRscRuntime`. It parses the policy once, so an origin with a path or
without a scheme throws at startup. A refused request gets its status, the
client code as a text body, `cache-control: no-store` and `x-laroux-build`;
any other request goes on to the action.

| Kind                                       | Request                                                 | Passes when                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------ | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rsc`, `json`, `query` POST, `island` POST | A JS action call, a JSON action, a long query or island | `Sec-Fetch-Mode` is not `navigate`, `Origin` is not `null`, and `Sec-Fetch-Site` is `same-origin` or `none` (`same-site` with `allowSameSite`). Without `Sec-Fetch-Site`, `Origin` equals the expected origin or an `allowedOrigins` entry. With neither header, only for an action with `headerless: "allow"`. `rsc` also needs `x-rsc-action` (else 400) and a text/plain or multipart body, `json` needs application/json, and urlencoded gets 415 |
| `form-page` (provisional)                  | A no-JS POST to a page                                  | The body is multipart, and `Sec-Fetch-Site` is `same-origin` with `Sec-Fetch-Mode: navigate` and `Sec-Fetch-Dest` `document`, `iframe` or `frame`. Without Fetch Metadata, `Origin` equals the expected origin. Anything else gets 403                                                                                                                                                                                                                |
| `query` GET, `island` GET                  | A query or server island fetch                          | Always, except a navigation or a `document` request, which gets 404                                                                                                                                                                                                                                                                                                                                                                                   |

The expected origin is `canonicalOrigin`, or the request's own origin when you
set none. Origins compare as the full scheme, host and port:
`http://example.com` and `https://example.com:8443` do not match
`https://example.com`. `X-Forwarded-Host` and `X-Forwarded-Proto` count only
with `trustProxy`, so set it only when a proxy you run writes them.
`allowedOrigins` names reverse-proxy origins that serve the app. It is not
CORS: laroux answers no preflight, and `x-rsc-action` forces one for every
cross-origin fetch.

The `form-page` row is provisional. Its values come from Chromium 159 and
WebKit 27.2 (WebKit sends no `Sec-Fetch-User`, which the guard does not read).
Firefox is not recorded yet, and the row may change when it is. A form inside
a frame passes because laroux's default `frame-ancestors 'self'` already
limits frames to same-origin pages.

#### Requests without Origin or Fetch Metadata

Browsers send `Origin` or `Sec-Fetch-Site` with every POST. curl, scripts,
server-to-server calls, old clients and some proxies that strip headers send
neither. The guard refuses those requests on the endpoints that can change
something:

- JS action calls (`POST <path>/_.rsc`), JSON actions
  (`POST /_laroux/a/<id>`), query POSTs and server island POSTs get 403 with
  the body `FORBIDDEN`, which the client reports as the `FORBIDDEN` code,
  unless the action sets `headerless: "allow"`.
- No-JS form posts to a page always get 403 `FORBIDDEN`, because the action
  id is in the body, which the guard does not read.
- Query GETs and server island GETs accept them: those endpoints have no side
  effects (cookie and session writes throw there), and CDNs revalidate them
  without these headers.

The reason is cross-site request forgery. A page on another site can make
your visitor's browser post to your app with the visitor's cookies, and
`Origin` and `Sec-Fetch-Site` are how the server tells those posts from your
own pages' posts. A request that carries neither cannot be told apart, so the
default refuses it.

In dev, pass `dev: { log }` to `createActionGuard`, and each such refusal logs
one line that names the action, the missing headers and the opt-in:

```text
laroux: 403 FORBIDDEN for action your_action_id (rsc): the request has neither an Origin nor a Sec-Fetch-Site header. Send an Origin header that matches the app's origin, or set headerless: "allow" on the action to accept such requests.
```

A script or another server that calls your app sends your app's origin in
`Origin`. With curl:

```bash
curl -X POST "https://example.com/_laroux/a/your_action_id" \
  -H "Origin: https://example.com" \
  -H "Content-Type: application/json" \
  --data '{"name":"Ada"}'
```

From a server, Node's and Deno's `fetch` let you set the header; a browser
sets it itself:

```typescript
const response = await fetch("https://example.com/_laroux/a/your_action_id", {
  method: "POST",
  headers: {
    origin: "https://example.com",
    "content-type": "application/json",
  },
  body: JSON.stringify({ name: "Ada" }),
});
```

`headerless: "allow"` in an action's `ActionMeta` turns the refusal off for
that action. A current browser on another site is still refused, because it
sends `Origin` or `Sec-Fetch-Site`. What the opt-in gives up is the requests
the guard cannot place: an old browser, an extension or a proxy that strips
both headers can then carry a forged post with your visitor's cookies to the
action. Use it only for an action that checks something a forged request
cannot carry, such as an API token in a header or a signed body, and never
for one that trusts cookies alone.

## 🔌 API Reference

### Navigation

| Export                  | Description                               |
| ----------------------- | ----------------------------------------- |
| `analyzeNavigation()`   | Analyze a navigation target URL           |
| `buildLinkConfig()`     | Build configuration for a link element    |
| `isExternalUrl()`       | Check if a URL is an absolute http(s) URL |
| `isSpecialProtocol()`   | Check for mailto:, tel:, etc.             |
| `NAVIGATION_EVENT_NAME` | Event name constant for navigation events |

### Router

| Export                | Description                         |
| --------------------- | ----------------------------------- |
| `matchRoute()`        | Match a URL against a route pattern |
| `findMatchingRoute()` | Find first matching route in a set  |
| `normalizePath()`     | Normalize URL path                  |
| `jsonResponse()`      | Create a JSON Response              |
| `errorResponse()`     | Create an error Response            |
| `HttpError`           | Named helpers for error Responses   |
| `parseCookieHeader()` | Parse a Cookie header into a Map    |
| `createPageRequest()` | Build the `request` prop of a page  |

### Image

| Export                      | Description                            |
| --------------------------- | -------------------------------------- |
| `buildImageAttributes()`    | Build HTML img attributes              |
| `buildPictureSources()`     | Build picture element source entries   |
| `buildPlaceholderStyles()`  | Build placeholder CSS styles           |
| `shouldShowPlaceholder()`   | Check if a blur placeholder applies    |
| `inferSrcSet()`             | Generate srcset from widths            |
| `parseImageSrc()`           | Parse image source URL                 |
| `buildFormatSrcSet()`       | Build srcset for a specific format     |
| `shouldUsePictureElement()` | Determine if picture element is needed |

### Configuration

| Export                  | Description                                  |
| ----------------------- | -------------------------------------------- |
| `DEFAULT_CONFIG`        | Complete default configuration               |
| `DEFAULT_SERVER`        | Default server settings                      |
| `DEFAULT_BUILD`         | Default build settings                       |
| `DEFAULT_SSR`           | Default SSR settings                         |
| `DEFAULT_IMAGES`        | Default image optimization settings          |
| `DEFAULT_BROWSER_SHIMS` | Modules client bundles replace, logging shim |

### Chunk Manifest

| Export               | Description                                    |
| -------------------- | ---------------------------------------------- |
| `ChunkManifest`      | A client build's manifest                      |
| `ComponentChunkInfo` | The main chunk and dependencies of a component |
| `FileInfo`           | Name, size and hash of a bundled file          |

### RSC Transforms

| Export                                                                 | Description                                                                           |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `analyzeModule`                                                        | A module's directive and inline server functions; fails on the directive build errors |
| `transformServerModule`                                                | The rsc graph's form of a "use server" module                                         |
| `transformServerReferenceStubs`                                        | The client and ssr graphs' form of a "use server" module                              |
| `transformInlineServerFunctions`                                       | Hoists, registers and seals inline server functions                                   |
| `transformClientModule`                                                | Client reference proxies for a "use client" module                                    |
| `clientReferenceId`                                                    | The reference id of a "use client" module                                             |
| `transformIslandAliases`                                               | Transform (i): alias references for deferred island children                          |
| `transformDeferRegistrations`                                          | Transform (iii): server island registrations                                          |
| `checkModuleImports`                                                   | The import build errors of a module in a graph                                        |
| `deriveId`, `idPathOf`, `resolveIdSalt`                                | Id derivation, the id path and the salt                                               |
| `readIdFlags`, `aliasIdOf`, `ActionFlags`                              | The flags byte, alias ids and the flag bits                                           |
| `readActionFlags`                                                      | The flags of a `defineAction` or `defineQuery` call                                   |
| `larouxIslandComponents`, `larouxLoadStrategy`, `larouxDeferComponent` | The default recognizers of Island, ClientOnly, `load` and Defer                       |
| `ALIASES_PROP`, `ISLAND_ID_PROP`                                       | The props the transforms add for the runtime                                          |
| `TransformError`                                                       | A build error with its code, path and offset                                          |

### RSC Runtime

| Export                                                                              | Description                                                                  |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `createRscRuntime`                                                                  | Dispatch for one build: `dispatchAction`, `dispatchFormPost`, `dispatchJson` |
| `RscRuntime.resolveBodyCap`                                                         | The body cap of a request, from the action id before any read                |
| `createReferenceTable`, `createServerManifest`, `createServerRequire`               | The reference table and what Flight resolves ids through                     |
| `createRegister`, `registerServerFunction` (`/rsc/flight-node`, `/rsc/flight-edge`) | The `register` runtime of the "use server" transforms                        |
| `flightServer` (`/rsc/flight-node`, `/rsc/flight-edge`)                             | The vendored Flight server for Node or Workers                               |
| `sealBound`, `unsealBound`                                                          | The `seal` and `unseal` runtime of the inline server function transform      |
| `keyringFromEnv`, `parseKeys`, `createKeyring`                                      | The keyring and its parser                                                   |
| `sealText`, `unsealText`, `signBytes`, `verifyBytes`, `sealExpiry`                  | Sealing and MACs on the keyring                                              |
| `registerRequestStore`, `currentRequest`, `createRequestState`, `recordEffect`      | The request store and what an action changed                                 |
| `attachActionMeta`, `actionMetaOf`, `runMiddleware`                                 | What the action helpers attach, and the middleware runner                    |
| `createEnvelope`, `serializeActionError`, `createControlSignal`                     | The envelope, error wire form and control signals                            |
| `flightHeaders`, `rejectResponse`, `staleFormResponse`                              | The Flight header policy and the pre-dispatch answers                        |
| `assertReactVersions`, `assertKeyringReady`, `parseBuildKeys`, `readFlightVersion`  | The startup checks                                                           |
| `HostContext`, `CacheProvider`, `SessionDriver`, `RateLimiter`, `Keyring`           | The host port types                                                          |
| `RejectError`, `SealError`, `StartupError`, `KeyringError`                          | The errors, with their statuses and codes                                    |

### Request Guard

| Export                                                                     | Description                                                                        |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `guardActionRequest`                                                       | The decision for one request and endpoint kind: pass, or a status, code and reason |
| `createActionGuard`                                                        | The `guard` option of `createRscRuntime`, with refusals as Responses and dev logs  |
| `headerlessLogLine`                                                        | The dev line of a refused request without Origin or Fetch Metadata                 |
| `GuardPolicy`, `GuardKind`, `GuardOptions`, `GuardDecision`, `GuardReason` | The policy, the kinds, what dispatch passes and the answer                         |
| `ActionGuardOptions`                                                       | The build header and the dev logger of `createActionGuard`                         |

## Upgrading from 4.x

These changes since 4.5.2 need a change in code, commands or files that use this
package. The [changelog](https://github.com/eser/stack/blob/main/CHANGELOG.md)
lists the changes in every package.

- Pages and layouts receive a `request` prop (`PageProps`, `LayoutProps`). Type
  them with the laroux types:

  ```typescript
  import type * as React from "react";
  import type * as laroux from "@eserstack/laroux";

  // Before: export function StoryPage(props: Record<string, unknown>)
  export function StoryPage(props: laroux.PageProps) {
    /* ... */
  }
  // Before: export function RootLayout(props: { children: React.ReactNode })
  export function RootLayout(props: laroux.LayoutProps<React.ReactNode>) {
    /* ... */
  }
  ```

- `matchRoute` and `findMatchingRoute` decode params and let a catch-all match
  its bare prefix, as in `@eserstack/standards`. Remove your own
  `decodeURIComponent` on params.
- `buildPictureSources` takes one options object (`PictureSourcesOptions`):

  ```typescript
  import * as laroux from "@eserstack/laroux";

  // Before
  laroux.buildPictureSources(basePath, ext, ["avif", "webp"], srcSet, sizes);
  // After
  laroux.buildPictureSources({
    ...laroux.parseImageSrc(src),
    formats: ["avif", "webp"],
    srcSet,
    sizes,
  });
  ```

- `buildPlaceholderStyles` writes `backgroundImage` as a quoted, escaped
  `url("...")` instead of `url(...)`. Only code that compares the exact string
  changes.
- `DEFAULT_BROWSER_SHIMS` gives client bundles a real `@eserstack/logging` that
  writes Warning and above to the browser console, instead of a no-op. To keep
  the browser silent, call `config.configure()` with a higher `lowestLevel` in
  client code, or map `@eserstack/logging` to another module in the app's
  `browserShims`.
- The chunk manifest types (`ChunkManifest`, `ComponentChunkInfo`, `FileInfo`)
  live in `@eserstack/laroux` (root and `./chunk-manifest`);
  `@eserstack/laroux-bundler` still re-exports them. Before: `ChunkManifest`
  from laroux-bundler. After: `laroux.ChunkManifest`.

---

🔗 For further details, visit the
[eserstack repository](https://github.com/eser/stack).
