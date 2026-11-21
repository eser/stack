// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Pure configuration steps of the host: merging the patches config hooks
 * return and filling in each environment's defaults.
 *
 * @module
 */

import * as errors from "./errors.ts";
import type {
  EnvironmentConfig,
  HostConfig,
  HostConfigPatch,
  ResolvedEnvironment,
} from "./types.ts";

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
};

/**
 * Merges `patch` into `base` and returns the result: plain objects merge key
 * by key, arrays are concatenated, and any other value replaces the old one.
 * An `undefined` in the patch keeps the old value.
 */
export const mergeDeep = <T>(base: T, patch: unknown): T => {
  if (patch === undefined) {
    return base;
  }

  if (Array.isArray(base) && Array.isArray(patch)) {
    return [...base, ...patch] as T;
  }

  if (!isPlainObject(base) || !isPlainObject(patch)) {
    return patch as T;
  }

  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    merged[key] = key in base ? mergeDeep(base[key], value) : value;
  }

  return merged as T;
};

/** Applies a config hook's patch to the configuration. */
export const applyConfigPatch = (
  config: HostConfig,
  patch: HostConfigPatch,
): HostConfig => {
  const environments: Record<string, EnvironmentConfig> = {
    ...config.environments,
  };

  for (const [name, envPatch] of Object.entries(patch.environments ?? {})) {
    const current = environments[name];
    environments[name] =
      current === undefined
        ? (envPatch as EnvironmentConfig)
        : mergeDeep(current, envPatch);
  }

  return {
    ...config,
    root: patch.root ?? config.root,
    mode: patch.mode ?? config.mode,
    environments,
  };
};

/**
 * Fills in an environment's defaults and checks the fields that cannot be
 * defaulted.
 */
export const resolveEnvironment = (
  name: string,
  config: EnvironmentConfig,
): ResolvedEnvironment => {
  if (config.consumer !== "client" && config.consumer !== "server") {
    throw new errors.HostConfigError(
      `environment "${name}": consumer is ${JSON.stringify(config.consumer)}; set it to "client" or "server"`,
    );
  }

  if (config.input === undefined) {
    throw new errors.HostConfigError(
      `environment "${name}" has no input; set input to its entry modules`,
    );
  }

  if (config.output?.dir === undefined) {
    throw new errors.HostConfigError(
      `environment "${name}" has no output.dir; set the directory it writes to`,
    );
  }

  const serverExternalPackages = config.serverExternalPackages ?? [];
  if (config.consumer === "client" && serverExternalPackages.length > 0) {
    throw new errors.HostConfigError(
      `environment "${name}" is a client environment and lists serverExternalPackages (${serverExternalPackages.join(", ")}); a browser bundle cannot leave packages external, so remove the list or make it a server environment`,
    );
  }

  if (config.consumer === "client" && config.noExternal !== undefined) {
    throw new errors.HostConfigError(
      `environment "${name}" is a client environment and sets noExternal; client environments bundle every package, so remove the option`,
    );
  }

  return {
    name,
    consumer: config.consumer,
    platform:
      config.platform ?? (config.consumer === "client" ? "browser" : "node"),
    input: config.input,
    output: config.output,
    conditions: config.conditions,
    alias: config.alias ?? {},
    define: config.define ?? {},
    inject: config.inject ?? {},
    jsx: config.jsx,
    external: config.external ?? [],
    noExternal: config.noExternal ?? true,
    serverExternalPackages,
    write: config.write ?? true,
    plugins: config.plugins ?? [],
    onLog: config.onLog,
  };
};
