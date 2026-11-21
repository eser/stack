// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The rolldown environment host: named environments built by one rolldown()
 * call each, host plugins with a fixed set of extra hooks, an AppBuilder that
 * orders the builds, a manifest per environment, and module maps with alias
 * entries.
 *
 * @module
 */

export { createHost } from "./host.ts";
export { HostConfigError, ModuleMapError } from "./errors.ts";
export { createEnvironmentManifest } from "./manifest.ts";
export { resolveModuleMap } from "./module-map.ts";
export { isExternalFor } from "./externals.ts";
export type {
  AliasReference,
  AppBuilder,
  AppBuildResult,
  ConfigEnv,
  DevServerHandler,
  EnvironmentBuild,
  EnvironmentBuildOptions,
  EnvironmentConfig,
  EnvironmentConsumer,
  EnvironmentManifest,
  EnvironmentOutput,
  EnvironmentPlatform,
  Host,
  HostConfig,
  HostConfigPatch,
  HostDevServer,
  HostExtraHooks,
  HostHookContext,
  HostPlugin,
  HostRolldownHooks,
  HotUpdateContext,
  ManifestChunk,
  ManifestModule,
  ModulePattern,
  ModuleReference,
  ResolvedEnvironment,
  ResolvedHostConfig,
  ResolvedReference,
} from "./types.ts";
