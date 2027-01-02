# Choose a workspace reader

Use `eser/codebase/workspace-discovery` when you need a package inventory.
For a CLI that only needs names, roots and manifests, call
`await discovery.discoverWorkspaceMetadata(root)`. Ajan resolves the root and
returns raw npm metadata, including private packages. Filter before displaying
or publishing results. Handle a bridge loading failure separately from a
missing workspace.

Use `await discovery.discoverPackages(root)` for the JavaScript configuration
loaders. Each result includes a path, parsed configuration and entry points.
Pass the configuration to `extractEntrypoints` if you need to recompute them.
For source directives, `eser/codebase/directive-analysis` re-exports the
shared implementation in `eser/core/standards/directive-analysis`.

## Choose the configuration boundary

The [file loader](../../pkg/@eserstack/config/file/loader.ts) delegates file
discovery and JSON or JSONC parsing to Go. It can call host parsers for richer
YAML and TOML values. A malformed file can raise `ConfigParseError` with the
path, format and cause. Keep these details out of user-facing errors if paths
are sensitive. Test your fallback choices with the same inputs used in production.

When you supply a computation yourself, use the public function contract
shown in [the custom adapter example](../examples/typescript/adapter.ts).
Return data and errors through that contract so callers can switch backends
without changing their business rules.
