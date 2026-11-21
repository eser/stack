// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Types of the rolldown environment host: named environments, host plugins,
 * the AppBuilder and the per-environment manifest.
 *
 * @module
 */

import type * as rolldown from "rolldown";

/** Who consumes an environment's output: a browser or a server runtime. */
export type EnvironmentConsumer = "client" | "server";

/** The rolldown platform an environment builds for. */
export type EnvironmentPlatform = "browser" | "node" | "neutral";

/** A bare module specifier pattern: a package name or a regular expression. */
export type ModulePattern = string | RegExp;

/** Where and how an environment writes its output. */
export type EnvironmentOutput = {
  /** The output directory, resolved against the host root. */
  readonly dir: string;
  readonly format?: rolldown.OutputOptions["format"];
  readonly entryFileNames?: rolldown.OutputOptions["entryFileNames"];
  readonly chunkFileNames?: rolldown.OutputOptions["chunkFileNames"];
  readonly assetFileNames?: rolldown.OutputOptions["assetFileNames"];
  readonly codeSplitting?: rolldown.OutputOptions["codeSplitting"];
  readonly minify?: rolldown.OutputOptions["minify"];
  readonly sourcemap?: rolldown.OutputOptions["sourcemap"];
};

/**
 * One named environment: one rolldown() call. The name is its key in
 * {@link HostConfig.environments}.
 */
export type EnvironmentConfig = {
  readonly consumer: EnvironmentConsumer;
  /** Defaults to `"browser"` for a client and `"node"` for a server. */
  readonly platform?: EnvironmentPlatform;
  readonly input: rolldown.InputOption;
  readonly output: EnvironmentOutput;
  /** `resolve.conditionNames` of the rolldown call. */
  readonly conditions?: readonly string[];
  /** `resolve.alias` of the rolldown call. */
  readonly alias?: Readonly<Record<string, string>>;
  /** `transform.define`: identifiers or member expressions to replace. */
  readonly define?: Readonly<Record<string, string>>;
  /**
   * `transform.inject`: a global name supplied by an import, either the
   * module's default export or `[module, exportName]`.
   */
  readonly inject?: Readonly<
    Record<string, string | readonly [string, string]>
  >;
  /** `transform.jsx`. */
  readonly jsx?: NonNullable<rolldown.InputOptions["transform"]>["jsx"];
  /** Bare specifiers always left external. */
  readonly external?: readonly ModulePattern[];
  /**
   * A server environment's bundling rule for bare specifiers: `true` (the
   * default) bundles every package except `serverExternalPackages`; a list
   * bundles only the packages it matches and leaves the others external.
   * Client environments bundle every package.
   */
  readonly noExternal?: true | readonly ModulePattern[];
  /**
   * Packages a server environment leaves external. The build fails when one
   * lists react in its dependencies or peerDependencies, because an external
   * copy would give the graph a second React.
   */
  readonly serverExternalPackages?: readonly string[];
  /** Whether builds write to disk unless the AppBuilder says otherwise. */
  readonly write?: boolean;
  /** Raw rolldown plugins for this environment only, passed through as is. */
  readonly plugins?: readonly rolldown.RolldownPluginOption[];
  /** rolldown's onLog, to filter or route this environment's logs. */
  readonly onLog?: rolldown.InputOptions["onLog"];
};

/** The host configuration. */
export type HostConfig = {
  /** The directory paths are resolved against; defaults to the current directory. */
  readonly root?: string;
  /** Passed to the config hooks; defaults to `"production"`. */
  readonly mode?: string;
  readonly plugins?: readonly HostPlugin[];
  readonly environments: Readonly<Record<string, EnvironmentConfig>>;
};

/** An environment after the config hooks ran, with its defaults filled in. */
export type ResolvedEnvironment = {
  readonly name: string;
  readonly consumer: EnvironmentConsumer;
  readonly platform: EnvironmentPlatform;
  readonly input: rolldown.InputOption;
  readonly output: EnvironmentOutput;
  readonly conditions: readonly string[] | undefined;
  readonly alias: Readonly<Record<string, string>>;
  readonly define: Readonly<Record<string, string>>;
  readonly inject: Readonly<Record<string, string | readonly [string, string]>>;
  readonly jsx: NonNullable<rolldown.InputOptions["transform"]>["jsx"];
  readonly external: readonly ModulePattern[];
  readonly noExternal: true | readonly ModulePattern[];
  readonly serverExternalPackages: readonly string[];
  readonly write: boolean;
  readonly plugins: readonly rolldown.RolldownPluginOption[];
  readonly onLog: rolldown.InputOptions["onLog"];
};

/** The configuration after every config hook ran. */
export type ResolvedHostConfig = {
  readonly root: string;
  readonly mode: string;
  readonly command: "build" | "serve";
  readonly plugins: readonly HostPlugin[];
  readonly environments: ReadonlyMap<string, ResolvedEnvironment>;
};

/** What the config hooks are told about the run. */
export type ConfigEnv = {
  readonly command: "build" | "serve";
  readonly mode: string;
};

/** A partial configuration a config hook returns; it is merged deeply. */
export type HostConfigPatch = {
  readonly root?: string;
  readonly mode?: string;
  readonly environments?: Readonly<Record<string, Partial<EnvironmentConfig>>>;
};

/** What the host adds to every rolldown hook context. */
export type HostHookContext = {
  /** The environment this hook call runs in. */
  readonly environment: ResolvedEnvironment;
};

type HookWithEnvironment<F> = F extends (
  this: infer This,
  ...args: infer Args
) => infer Return
  ? (this: This & HostHookContext, ...args: Args) => Return
  : F;

type HookEntry<H> = H extends (...args: never[]) => unknown
  ? HookWithEnvironment<H>
  : H extends { readonly handler: infer F }
    ? Omit<H, "handler"> & { handler: HookWithEnvironment<F> }
    : H;

/** rolldown's plugin hooks, each with `this.environment` in its context. */
export type HostRolldownHooks = {
  [K in keyof rolldown.Plugin]: HookEntry<rolldown.Plugin[K]>;
};

/** A fetch-style request handler a dev server mounts. */
export type DevServerHandler = (
  request: Request,
) => Response | undefined | Promise<Response | undefined>;

/** What `configureDevServer` gets: the environments and a way to mount handlers. */
export type HostDevServer = {
  readonly environments: ReadonlyMap<string, ResolvedEnvironment>;
  /** Mounts a handler; one that answers `undefined` passes the request on. */
  readonly use: (handler: DevServerHandler) => void;
};

/** What `hotUpdate` gets for a changed file. */
export type HotUpdateContext = {
  readonly environment: ResolvedEnvironment;
  readonly file: string;
  /** The ids of the environment's modules built from the file. */
  readonly modules: readonly string[];
  readonly timestamp: number;
};

/**
 * The hooks the host supports beyond rolldown's. This list is fixed; a hook
 * is added only by amending ADR 0007.
 */
export type HostExtraHooks = {
  /** Orders the plugin before (`"pre"`) or after (`"post"`) the others. */
  readonly enforce?: "pre" | "post";
  /** Whether the plugin takes part in an environment's builds. */
  readonly applyToEnvironment?: (environment: ResolvedEnvironment) => boolean;
  /** Changes the configuration before environments resolve. */
  readonly config?: (
    config: HostConfig,
    env: ConfigEnv,
  ) => HostConfigPatch | void | Promise<HostConfigPatch | void>;
  /** Changes one environment before it resolves. */
  readonly configEnvironment?: (
    name: string,
    config: EnvironmentConfig,
    env: ConfigEnv,
  ) =>
    | Partial<EnvironmentConfig>
    | void
    | Promise<Partial<EnvironmentConfig> | void>;
  /** Reads the resolved configuration. */
  readonly configResolved?: (
    config: ResolvedHostConfig,
  ) => void | Promise<void>;
  /** Runs the environment builds in the order the plugin needs. */
  readonly buildApp?: (builder: AppBuilder) => void | Promise<void>;
  /** Called by a dev server; the host's build never calls it. */
  readonly configureDevServer?: (server: HostDevServer) => void | Promise<void>;
  /** Called by a dev server for a changed file; the host's build never calls it. */
  readonly hotUpdate?: (context: HotUpdateContext) => void | Promise<void>;
};

/** A plugin of the host: rolldown hooks plus the host's extra hooks. */
export type HostPlugin = HostRolldownHooks & HostExtraHooks;

/** One chunk of an environment's output. */
export type ManifestChunk = {
  readonly file: string;
  readonly name: string;
  readonly isEntry: boolean;
  readonly isDynamicEntry: boolean;
  /** The module the chunk is the entry of, if any. */
  readonly facadeModuleId: string | null;
  /** Chunk files this chunk imports statically. */
  readonly imports: readonly string[];
  /** Chunk files this chunk imports dynamically. */
  readonly dynamicImports: readonly string[];
  /** CSS assets emitted from the chunk's modules. */
  readonly css: readonly string[];
  /** Other assets emitted from the chunk's modules. */
  readonly assets: readonly string[];
  readonly moduleIds: readonly string[];
};

/** A module of an environment's graph and the modules it imports. */
export type ManifestModule = {
  readonly id: string;
  readonly isEntry: boolean;
  readonly importedIds: readonly string[];
  readonly dynamicallyImportedIds: readonly string[];
};

/** What one environment build produced, built in generateBundle. */
export type EnvironmentManifest = {
  readonly environment: string;
  /** Entry name to entry chunk file. */
  readonly entries: ReadonlyMap<string, string>;
  readonly chunks: ReadonlyMap<string, ManifestChunk>;
  /** Module id to the chunk files that hold it. */
  readonly byModuleId: ReadonlyMap<string, readonly string[]>;
  /** Every module of the graph, for reachability walks. */
  readonly modules: ReadonlyMap<string, ManifestModule>;
};

/** The result of one environment build. */
export type EnvironmentBuild = {
  readonly environment: string;
  readonly output: rolldown.RolldownOutput;
  readonly manifest: EnvironmentManifest;
  readonly written: boolean;
  readonly durationMs: number;
};

/** Options of one {@link AppBuilder.build} call. */
export type EnvironmentBuildOptions = {
  /** Overrides the environment's `write`; `false` makes a scan pass. */
  readonly write?: boolean;
};

/** Runs environment builds in an adapter's order. */
export type AppBuilder = {
  readonly config: ResolvedHostConfig;
  readonly environments: ReadonlyMap<string, ResolvedEnvironment>;
  /** Builds one environment; a later call builds it again. */
  readonly build: (
    name: string,
    options?: EnvironmentBuildOptions,
  ) => Promise<EnvironmentBuild>;
  /** The manifest of the environment's last build. */
  readonly manifest: (name: string) => EnvironmentManifest;
  /** State the plugins share across builds. */
  readonly shared: Map<string, unknown>;
};

/** The result of {@link Host.build}. */
export type AppBuildResult = {
  /** The last build of each environment, in the order they ran. */
  readonly environments: ReadonlyMap<string, EnvironmentBuild>;
  readonly durationMs: number;
};

/** A configured host. */
export type Host = {
  /** Runs the config hooks; build() calls it too. */
  readonly resolve: () => Promise<ResolvedHostConfig>;
  /** Runs the buildApp hooks, then builds every environment not built yet. */
  readonly build: () => Promise<AppBuildResult>;
};

/** A module map entry for a module of an environment. */
export type ModuleReference = {
  readonly id: string;
  /** The module id, as rolldown names it in the manifest. */
  readonly module: string;
};

/** A module map entry that stands for another entry's module. */
export type AliasReference = {
  readonly id: string;
  /** The id of the module reference it stands for. */
  readonly target: string;
};

/** A module map entry with the chunks that load it. */
export type ResolvedReference = {
  readonly id: string;
  readonly module: string;
  /** The chunk file that holds the module. */
  readonly file: string;
  /** `file` first, then every chunk it imports statically, directly or not. */
  readonly chunks: readonly string[];
  /** For an alias, the reference it stands for. */
  readonly target?: string;
};
