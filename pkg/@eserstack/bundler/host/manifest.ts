// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The per-environment manifest: entries, chunks with their imports, CSS and
 * assets, the chunks of each module, and the module graph.
 *
 * @module
 */

import type * as rolldown from "rolldown";
import type {
  EnvironmentManifest,
  ManifestChunk,
  ManifestModule,
} from "./types.ts";

const CSS_FILE = /\.css$/;

/**
 * Builds the manifest of one build from its output bundle and module graph.
 * An asset belongs to a chunk when one of its original file names is a
 * module of the chunk, which is how a plugin that loads a file as a module
 * and emits it as an asset ties the two.
 */
export const createEnvironmentManifest = (
  environment: string,
  bundle: rolldown.OutputBundle,
  modules: readonly ManifestModule[],
): EnvironmentManifest => {
  const assetsByModule = new Map<string, string[]>();
  for (const item of Object.values(bundle)) {
    if (item.type !== "asset") {
      continue;
    }

    for (const original of item.originalFileNames) {
      const list = assetsByModule.get(original) ?? [];
      list.push(item.fileName);
      assetsByModule.set(original, list);
    }
  }

  const entries = new Map<string, string>();
  const chunks = new Map<string, ManifestChunk>();
  const byModuleId = new Map<string, string[]>();

  for (const item of Object.values(bundle)) {
    if (item.type !== "chunk") {
      continue;
    }

    if (item.isEntry) {
      entries.set(item.name, item.fileName);
    }

    const owned = new Set<string>();
    for (const moduleId of item.moduleIds) {
      for (const asset of assetsByModule.get(moduleId) ?? []) {
        owned.add(asset);
      }

      const files = byModuleId.get(moduleId) ?? [];
      files.push(item.fileName);
      byModuleId.set(moduleId, files);
    }

    chunks.set(item.fileName, {
      file: item.fileName,
      name: item.name,
      isEntry: item.isEntry,
      isDynamicEntry: item.isDynamicEntry,
      facadeModuleId: item.facadeModuleId,
      imports: [...item.imports],
      dynamicImports: [...item.dynamicImports],
      css: [...owned].filter((file) => CSS_FILE.test(file)),
      assets: [...owned].filter((file) => !CSS_FILE.test(file)),
      moduleIds: [...item.moduleIds],
    });
  }

  return {
    environment,
    entries,
    chunks,
    byModuleId,
    modules: new Map(modules.map((module) => [module.id, module])),
  };
};

/** The modules rolldown knows in a hook context, as manifest modules. */
export const collectModules = (
  context: rolldown.PluginContext,
): readonly ManifestModule[] => {
  const modules: ManifestModule[] = [];

  for (const id of context.getModuleIds()) {
    const info = context.getModuleInfo(id);
    if (info === null) {
      continue;
    }

    modules.push({
      id,
      isEntry: info.isEntry,
      importedIds: [...info.importedIds],
      dynamicallyImportedIds: [...info.dynamicallyImportedIds],
    });
  }

  return modules;
};

/**
 * The plugin that builds the manifest last in generateBundle and hands it to
 * `onManifest`.
 */
export const manifestPlugin = (
  environment: string,
  onManifest: (manifest: EnvironmentManifest) => void,
): rolldown.Plugin => ({
  name: "bundler-host:manifest",
  generateBundle: {
    order: "post",
    handler(_options, bundle) {
      onManifest(
        createEnvironmentManifest(environment, bundle, collectModules(this)),
      );
    },
  },
});
