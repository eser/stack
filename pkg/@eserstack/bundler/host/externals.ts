// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Which bare imports an environment leaves external, and the check that keeps
 * React out of a server environment's external packages.
 *
 * @module
 */

import { runtime } from "@eserstack/standards/cross-runtime";
import * as errors from "./errors.ts";
import * as sequence from "./sequence.ts";
import type { ModulePattern, ResolvedEnvironment } from "./types.ts";

/** Whether a specifier names a package rather than a path or a virtual id. */
export const isBareSpecifier = (specifier: string): boolean => {
  if (specifier.length === 0) {
    return false;
  }

  if (specifier.startsWith(".") || specifier.startsWith("/")) {
    return false;
  }

  if (specifier.startsWith("\0") || /^[a-zA-Z]:[\\/]/.test(specifier)) {
    return false;
  }

  // node:fs, data:, virtual:… and other schemes are not packages.
  return !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(specifier);
};

/** The package a bare specifier imports from: `@scope/name` or `name`. */
export const packageNameOf = (specifier: string): string => {
  const parts = specifier.split("/");

  return specifier.startsWith("@")
    ? parts.slice(0, 2).join("/")
    : (parts[0] ?? specifier);
};

const matches = (
  patterns: readonly ModulePattern[],
  specifier: string,
): boolean => {
  const name = packageNameOf(specifier);

  return patterns.some((pattern) =>
    typeof pattern === "string"
      ? pattern === name || pattern === specifier
      : pattern.test(specifier),
  );
};

/**
 * Decides whether an environment leaves an import external. The `external`
 * list applies to every specifier as written; the other rules apply to bare
 * imports only, so paths, virtual ids and resolved ids are bundled.
 */
export const isExternalFor = (
  environment: ResolvedEnvironment,
  specifier: string,
  isResolved: boolean,
): boolean => {
  if (isResolved) {
    return false;
  }

  if (matches(environment.external, specifier)) {
    return true;
  }

  if (!isBareSpecifier(specifier)) {
    return false;
  }

  if (environment.consumer === "client") {
    return false;
  }

  if (matches(environment.serverExternalPackages, specifier)) {
    return true;
  }

  if (environment.noExternal === true) {
    return false;
  }

  return !matches(environment.noExternal, specifier);
};

type PackageManifest = {
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
};

/** The field of a package.json that lists react, if one does. */
export const reactDependencyField = (
  manifest: PackageManifest,
): "dependencies" | "peerDependencies" | undefined => {
  if (manifest.dependencies?.["react"] !== undefined) {
    return "dependencies";
  }

  if (manifest.peerDependencies?.["react"] !== undefined) {
    return "peerDependencies";
  }

  return undefined;
};

/** The directory and each of its parents, nearest first. */
const ancestorsOf = (dir: string): readonly string[] => {
  const dirs = [dir];
  for (
    let parent = runtime.path.dirname(dir);
    parent !== dirs[dirs.length - 1];
    parent = runtime.path.dirname(parent)
  ) {
    dirs.push(parent);
  }

  return dirs;
};

/** The nearest `node_modules/<name>/package.json` from root upward. */
const findPackageManifest = async (
  root: string,
  name: string,
): Promise<string | undefined> => {
  const candidates = ancestorsOf(runtime.path.resolve(root)).map((dir) =>
    runtime.path.join(dir, "node_modules", name, "package.json"),
  );
  const found = await Promise.all(
    candidates.map((candidate) => runtime.fs.exists(candidate)),
  );

  return candidates[found.indexOf(true)];
};

/**
 * Fails when a package on a server environment's serverExternalPackages is
 * not installed or lists react, since an external package that depends on
 * react loads a second copy of React next to the bundled one.
 */
export const checkServerExternalPackages = async (
  root: string,
  environment: ResolvedEnvironment,
): Promise<void> => {
  await sequence.inSequence(
    environment.serverExternalPackages,
    async (name) => {
      const manifestPath = await findPackageManifest(root, name);
      if (manifestPath === undefined) {
        throw new errors.HostConfigError(
          `environment "${environment.name}": serverExternalPackages lists "${name}", which is not installed under ${root}; install it or remove it from the list`,
        );
      }

      const manifest = JSON.parse(
        await runtime.fs.readTextFile(manifestPath),
      ) as PackageManifest;
      const field = reactDependencyField(manifest);
      if (field !== undefined) {
        throw new errors.HostConfigError(
          `environment "${environment.name}": serverExternalPackages lists "${name}", whose ${field} include react (${manifestPath}); an external copy would load a second React, so remove it from serverExternalPackages to bundle it`,
        );
      }
    },
  );
};
