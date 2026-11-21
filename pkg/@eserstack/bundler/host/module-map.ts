// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Module maps over an environment manifest: each entry names a module and
 * gets the chunks that load it. An alias entry stands for another entry and
 * resolves to the same module and chunks, so loading it never loads the
 * module a second time. The host gives aliases no other meaning.
 *
 * @module
 */

import * as errors from "./errors.ts";
import type {
  AliasReference,
  EnvironmentManifest,
  ModuleReference,
  ResolvedReference,
} from "./types.ts";

const isAlias = (
  reference: ModuleReference | AliasReference,
): reference is AliasReference => "target" in reference;

/** The chunk that holds a module: the one it is the entry of, if any. */
const chunkOf = (
  manifest: EnvironmentManifest,
  moduleId: string,
): string | undefined => {
  const files = manifest.byModuleId.get(moduleId) ?? [];

  return (
    files.find(
      (file) => manifest.chunks.get(file)?.facadeModuleId === moduleId,
    ) ?? files[0]
  );
};

/** A chunk file and every chunk it imports statically, breadth first. */
const staticClosure = (
  manifest: EnvironmentManifest,
  file: string,
): readonly string[] => {
  const seen = new Set<string>([file]);
  const queue = [file];

  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    for (const imported of manifest.chunks.get(next)?.imports ?? []) {
      if (!seen.has(imported)) {
        seen.add(imported);
        queue.push(imported);
      }
    }
  }

  return [...seen];
};

/**
 * Resolves module map entries against an environment's manifest. A module
 * entry names a module id of the build; an alias names another entry's id
 * and gets that entry's module and chunks.
 */
export const resolveModuleMap = (
  manifest: EnvironmentManifest,
  references: readonly (ModuleReference | AliasReference)[],
): ReadonlyMap<string, ResolvedReference> => {
  const resolved = new Map<string, ResolvedReference>();

  for (const reference of references) {
    if (resolved.has(reference.id)) {
      throw new errors.ModuleMapError(
        `module map entry "${reference.id}" is listed twice; give each entry its own id`,
      );
    }

    if (isAlias(reference)) {
      continue;
    }

    const file = chunkOf(manifest, reference.module);
    if (file === undefined) {
      throw new errors.ModuleMapError(
        `module map entry "${reference.id}" names module ${reference.module}, which is not in the "${manifest.environment}" build; add it to the environment's input or fix the module id`,
      );
    }

    resolved.set(reference.id, {
      id: reference.id,
      module: reference.module,
      file,
      chunks: staticClosure(manifest, file),
    });
  }

  for (const reference of references) {
    if (!isAlias(reference)) {
      continue;
    }

    if (resolved.has(reference.id)) {
      throw new errors.ModuleMapError(
        `module map entry "${reference.id}" is listed twice; give each entry its own id`,
      );
    }

    const target = resolved.get(reference.target);
    if (target === undefined || target.target !== undefined) {
      throw new errors.ModuleMapError(
        `alias "${reference.id}" stands for "${reference.target}", which is not a module entry of this map; point it at a module entry`,
      );
    }

    resolved.set(reference.id, {
      id: reference.id,
      module: target.module,
      file: target.file,
      chunks: target.chunks,
      target: target.id,
    });
  }

  return resolved;
};
