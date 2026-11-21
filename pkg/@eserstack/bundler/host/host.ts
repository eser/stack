// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The rolldown environment host: resolves the configuration through the
 * plugins' config hooks, runs one rolldown() call per environment build, and
 * lets buildApp hooks order the builds.
 *
 * @module
 */

import * as rolldownApi from "rolldown";
import type * as rolldown from "rolldown";
import { runtime } from "@eserstack/standards/cross-runtime";
import * as configSteps from "./config.ts";
import * as errors from "./errors.ts";
import * as externals from "./externals.ts";
import * as manifests from "./manifest.ts";
import * as plugins from "./plugins.ts";
import * as sequence from "./sequence.ts";
import type {
  AppBuilder,
  AppBuildResult,
  ConfigEnv,
  EnvironmentBuild,
  EnvironmentBuildOptions,
  EnvironmentManifest,
  Host,
  HostConfig,
  ResolvedEnvironment,
  ResolvedHostConfig,
} from "./types.ts";

const resolveConfig = async (
  config: HostConfig,
): Promise<ResolvedHostConfig> => {
  const env: ConfigEnv = {
    command: "build",
    mode: config.mode ?? "production",
  };
  const sorted = plugins.sortPlugins(config.plugins ?? []);

  let current = config;
  await sequence.inSequence(sorted, async (plugin) => {
    const patch = await plugin.config?.(current, env);
    if (patch !== undefined && patch !== null) {
      current = configSteps.applyConfigPatch(current, patch);
    }
  });

  const root = runtime.path.resolve(current.root ?? runtime.process.cwd());
  const environments = new Map<string, ResolvedEnvironment>();

  await sequence.inSequence(
    Object.entries(current.environments),
    async ([name, initial]) => {
      let envConfig = initial;
      await sequence.inSequence(sorted, async (plugin) => {
        const patch = await plugin.configEnvironment?.(name, envConfig, env);
        if (patch !== undefined && patch !== null) {
          envConfig = configSteps.mergeDeep(envConfig, patch);
        }
      });

      const environment = configSteps.resolveEnvironment(name, envConfig);
      environments.set(name, {
        ...environment,
        output: {
          ...environment.output,
          dir: runtime.path.resolve(root, environment.output.dir),
        },
      });
    },
  );

  const resolved: ResolvedHostConfig = {
    root,
    mode: current.mode ?? env.mode,
    command: env.command,
    plugins: sorted,
    environments,
  };

  await sequence.inSequence(environments.values(), (environment) =>
    environment.consumer === "server"
      ? externals.checkServerExternalPackages(root, environment)
      : undefined,
  );
  await sequence.inSequence(sorted, (plugin) =>
    plugin.configResolved?.(resolved),
  );

  return resolved;
};

const outputOptionsOf = (
  environment: ResolvedEnvironment,
): rolldown.OutputOptions => {
  const { output } = environment;
  const options: rolldown.OutputOptions = {
    dir: output.dir,
    format: output.format ?? "esm",
  };

  if (output.entryFileNames !== undefined) {
    options.entryFileNames = output.entryFileNames;
  }

  if (output.chunkFileNames !== undefined) {
    options.chunkFileNames = output.chunkFileNames;
  }

  if (output.assetFileNames !== undefined) {
    options.assetFileNames = output.assetFileNames;
  }

  if (output.codeSplitting !== undefined) {
    options.codeSplitting = output.codeSplitting;
  }

  if (output.minify !== undefined) {
    options.minify = output.minify;
  }

  if (output.sourcemap !== undefined) {
    options.sourcemap = output.sourcemap;
  }

  return options;
};

const inputOptionsOf = (
  config: ResolvedHostConfig,
  environment: ResolvedEnvironment,
  onManifest: (manifest: EnvironmentManifest) => void,
): rolldown.InputOptions => {
  const inject: Record<string, string | [string, string]> = {};
  for (const [name, source] of Object.entries(environment.inject)) {
    inject[name] = typeof source === "string" ? source : [source[0], source[1]];
  }

  const options: rolldown.InputOptions = {
    input: environment.input,
    cwd: config.root,
    platform: environment.platform,
    resolve: {
      alias: { ...environment.alias },
      ...(environment.conditions === undefined
        ? {}
        : { conditionNames: [...environment.conditions] }),
    },
    transform: {
      define: { ...environment.define },
      inject,
      ...(environment.jsx === undefined ? {} : { jsx: environment.jsx }),
    },
    external: (id, _importer, isResolved) =>
      externals.isExternalFor(environment, id, isResolved),
    plugins: [
      ...plugins
        .pluginsFor(config.plugins, environment)
        .map((plugin) => plugins.toRolldownPlugin(plugin, environment)),
      ...environment.plugins,
      manifests.manifestPlugin(environment.name, onManifest),
    ],
  };

  if (environment.onLog !== undefined) {
    options.onLog = environment.onLog;
  }

  return options;
};

const buildEnvironment = async (
  config: ResolvedHostConfig,
  environment: ResolvedEnvironment,
  options: EnvironmentBuildOptions,
): Promise<EnvironmentBuild> => {
  const started = performance.now();
  let manifest: EnvironmentManifest | undefined;
  const write = options.write ?? environment.write;

  const bundle = await rolldownApi.rolldown(
    inputOptionsOf(config, environment, (built) => {
      manifest = built;
    }),
  );

  let output: rolldown.RolldownOutput;
  try {
    const outputOptions = outputOptionsOf(environment);
    output = write
      ? await bundle.write(outputOptions)
      : await bundle.generate(outputOptions);
  } finally {
    await bundle.close();
  }

  if (manifest === undefined) {
    throw new errors.HostConfigError(
      `environment "${environment.name}" finished without a manifest; a plugin removed the host's generateBundle hook`,
    );
  }

  return {
    environment: environment.name,
    output,
    manifest,
    written: write,
    durationMs: performance.now() - started,
  };
};

/**
 * Creates a host for the configuration. Nothing runs until resolve() or
 * build() is called.
 *
 * @example
 * ```ts
 * import * as host from "@eserstack/bundler/host";
 *
 * const app = host.createHost({
 *   environments: {
 *     client: { consumer: "client", input: "./src/main.ts", output: { dir: "dist/client" } },
 *     server: { consumer: "server", input: "./src/server.ts", output: { dir: "dist/server" } },
 *   },
 * });
 * const result = await app.build();
 * ```
 */
export const createHost = (config: HostConfig): Host => {
  let resolving: Promise<ResolvedHostConfig> | undefined;
  const resolve = (): Promise<ResolvedHostConfig> => {
    resolving ??= resolveConfig(config);

    return resolving;
  };

  const build = async (): Promise<AppBuildResult> => {
    const started = performance.now();
    const resolved = await resolve();
    const builds = new Map<string, EnvironmentBuild>();

    const environmentNamed = (name: string): ResolvedEnvironment => {
      const environment = resolved.environments.get(name);
      if (environment === undefined) {
        throw new errors.HostConfigError(
          `no environment "${name}"; the host has ${[...resolved.environments.keys()].map((known) => `"${known}"`).join(", ")}`,
        );
      }

      return environment;
    };

    const builder: AppBuilder = {
      config: resolved,
      environments: resolved.environments,
      shared: new Map(),
      build: async (name, options = {}) => {
        const result = await buildEnvironment(
          resolved,
          environmentNamed(name),
          options,
        );
        builds.delete(name);
        builds.set(name, result);

        return result;
      },
      manifest: (name) => {
        environmentNamed(name);
        const built = builds.get(name);
        if (built === undefined) {
          throw new errors.HostConfigError(
            `environment "${name}" has not been built yet; build it before reading its manifest`,
          );
        }

        return built.manifest;
      },
    };

    await sequence.inSequence(resolved.plugins, (plugin) =>
      plugin.buildApp?.(builder),
    );
    await sequence.inSequence(resolved.environments.keys(), (name) =>
      builds.has(name) ? undefined : builder.build(name),
    );

    return { environments: builds, durationMs: performance.now() - started };
  };

  return { resolve, build };
};
