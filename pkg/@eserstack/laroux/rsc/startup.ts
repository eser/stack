// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The checks the rsc graph runs before it serves (doc-3 sections 2, 6.2
 * and decision-59): React versions, the keyring and the kids the build used.
 * On Workers they run on the first request.
 *
 * @module
 */

import * as errors from "./errors.ts";
import type * as keyringTypes from "./keyring.ts";

/**
 * The oldest React laroux runs on: the bottom of its react and react-dom
 * peer range (decision-59).
 */
export const REACT_VERSION_FLOOR = "19.3.1";

/** The versions the rsc graph sees. */
export type ReactVersions = {
  /** `React.version` of the react the rsc graph bundles. */
  readonly react: string;
  /** `ReactDOM.version` of the react-dom it bundles. */
  readonly reactDom: string;
  /**
   * The version of the Flight runtime vendored in @vitejs/plugin-rsc
   * (`readFlightVersion` at build time).
   */
  readonly flight: string;
};

const parseVersion = (
  version: string,
): readonly [number, number, number, boolean] | null => {
  const match = /^(\d+)\.(\d+)\.(\d+)(-.+)?$/.exec(version);

  if (match === null) {
    return null;
  }

  return [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    match[4] !== undefined,
  ];
};

/** Whether `version` is at least `floor`; a prerelease counts as below its release. */
export const meetsFloor = (version: string, floor: string): boolean => {
  const have = parseVersion(version);
  const need = parseVersion(floor);

  if (have === null || need === null) {
    return false;
  }

  for (let index = 0; index < 3; index++) {
    const a = have[index] as number;
    const b = need[index] as number;

    if (a !== b) {
      return a > b;
    }
  }

  return !have[3] || need[3];
};

/**
 * Refuses to start when react, react-dom and the Flight runtime report
 * different versions, since Flight must run with the exact React it was
 * built for, or when they are below the floor.
 */
export const assertReactVersions = (
  versions: ReactVersions,
  floor: string = REACT_VERSION_FLOOR,
): void => {
  const { react, reactDom, flight } = versions;

  if (react !== reactDom || react !== flight) {
    throw new errors.StartupError(
      `react ${react}, react-dom ${reactDom} and the Flight runtime of @vitejs/plugin-rsc ${flight} must be the same version; install the react and react-dom that @vitejs/plugin-rsc vendors`,
    );
  }

  if (!meetsFloor(react, floor)) {
    throw new errors.StartupError(
      `react ${react} is below ${floor}, the oldest version laroux runs on`,
    );
  }
};

/**
 * The version of the Flight runtime @vitejs/plugin-rsc vendors, read from
 * its `dist/vendor/react-server-dom/package.json`. A build-time helper for
 * Node: the build passes the result into the rsc entry, whose dist has no
 * node_modules to read.
 */
export const readFlightVersion = async (
  readText: (url: URL) => Promise<string>,
  resolve: (specifier: string) => string = import.meta.resolve,
): Promise<string> => {
  const pluginPackage = new URL(resolve("@vitejs/plugin-rsc/package.json"));
  const vendored = new URL(
    "dist/vendor/react-server-dom/package.json",
    pluginPackage,
  );
  const manifest: unknown = JSON.parse(await readText(vendored));
  const version =
    typeof manifest === "object" && manifest !== null
      ? (manifest as { version?: unknown }).version
      : undefined;

  if (typeof version !== "string") {
    throw new errors.StartupError(
      `${vendored.pathname} names no version of the Flight runtime`,
    );
  }

  return version;
};

/** What the keyring startup check reads. */
export type KeyringReadiness = {
  readonly keyring: keyringTypes.Keyring | null;
  /**
   * The build uses sealing, fetch-mode Defers or the sealed-cookie session
   * driver, so it cannot serve without keys.
   */
  readonly required: boolean;
  /** The kids of `dist/server/laroux-build-keys.json`. */
  readonly buildKids: readonly string[];
};

/**
 * Refuses to start without a keyring when the build needs one (a
 * per-isolate random key would break seals across Workers isolates, so
 * there is no fallback), or when the build sealed or signed output with a
 * kid the keyring lacks.
 */
export const assertKeyringReady = (readiness: KeyringReadiness): void => {
  const { keyring, buildKids } = readiness;

  if (keyring === null) {
    if (readiness.required || buildKids.length > 0) {
      throw new errors.StartupError(
        "the build seals or signs values, and neither LAROUX_KEYS nor LAROUX_SECRET is set",
      );
    }

    return;
  }

  for (const kid of buildKids) {
    if (!keyring.has(kid)) {
      throw new errors.StartupError(
        `the build used the kid ${kid}, which the keyring lacks; add it back to LAROUX_KEYS or rebuild with the current keys`,
      );
    }
  }
};

/**
 * Reads the kids of `laroux-build-keys.json` (`{ "kids": [...] }`).
 */
export const parseBuildKeys = (text: string): readonly string[] => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new errors.StartupError("laroux-build-keys.json is not JSON");
  }

  const kids =
    typeof parsed === "object" && parsed !== null
      ? (parsed as { kids?: unknown }).kids
      : undefined;

  if (
    !Array.isArray(kids) ||
    !kids.every(
      (kid) => typeof kid === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(kid),
    )
  ) {
    throw new errors.StartupError(
      'laroux-build-keys.json must hold { "kids": [<kid>, ...] }',
    );
  }

  return Object.freeze([...kids] as string[]);
};
