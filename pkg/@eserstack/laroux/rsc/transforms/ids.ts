// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Ids of server functions, client references and server islands (doc-3
 * section 6.1): `base64url(flags || SHA-256("laroux/<kind>/v1\0" + salt +
 * "\0" + path + "\0" + exportName)[0..15])`, 22 characters.
 *
 * @module
 */

/** The bits of an action id's flags byte. Island and client ids use 0. */
export const ActionFlags = {
  /** A defineQuery function. */
  query: 1,
  /** `concurrency: "parallel"`: the client queue skips it. */
  parallel: 2,
  /** Its bound arguments are sealed: inline closures and `bound: "sealed"`. */
  sealedBound: 4,
  /** `defineAction({ state: true })`. */
  state: 8,
  /** State mode without `usesPrevState`: prevState travels as a marker. */
  prevStateOpaque: 16,
  /** `accept: "json"`. */
  jsonAccept: 32,
} as const;

/** What an id names. */
export type IdKind = "action" | "island" | "client";

export type IdInput = {
  readonly kind: IdKind;
  readonly salt: string;
  /** The id path of the module (idPathOf). */
  readonly path: string;
  readonly exportName: string;
  readonly flags?: number;
};

const ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

const NODE_MODULES = "/node_modules/";

const toBase64Url = (bytes: Uint8Array): string => {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
};

/** Derives the id of an export. The flags byte must be 0 to 255. */
export const deriveId = async (input: IdInput): Promise<string> => {
  const flags = input.flags ?? 0;

  if (!Number.isInteger(flags) || flags < 0 || flags > 255) {
    throw new RangeError(`id flags must be a byte, got ${flags}`);
  }

  const text = `laroux/${input.kind}/v1\0${input.salt}\0${input.path}\0${input.exportName}`;
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
  );
  const bytes = new Uint8Array(16);

  bytes[0] = flags;
  bytes.set(digest.subarray(0, 15), 1);

  return toBase64Url(bytes);
};

/**
 * The path an id hashes: relative to the root with `/` separators, or
 * `<package>/<path inside the package>` inside node_modules, so neither the
 * checkout location nor the package manager's store layout changes an id.
 */
export const idPathOf = (file: string, root: string): string => {
  const normalized = file.replaceAll("\\", "/");
  const inPackage = normalized.lastIndexOf(NODE_MODULES);

  if (inPackage !== -1) {
    return normalized.slice(inPackage + NODE_MODULES.length);
  }

  const base = root.replaceAll("\\", "/").replace(/\/+$/, "");

  if (normalized.startsWith(`${base}/`)) {
    return normalized.slice(base.length + 1);
  }

  throw new RangeError(`${file} is outside the app root ${root}`);
};

export type IdSaltSources = {
  /** `ids.salt` from laroux.config. */
  readonly config?: string | null;
  /** The `LAROUX_ID_SALT` environment variable at build time. */
  readonly env?: string | null;
  /** The app's package.json name. */
  readonly packageName: string;
};

/** The id salt: the config value, the env var, else the package name. */
export const resolveIdSalt = (sources: IdSaltSources): string => {
  for (const candidate of [sources.config, sources.env]) {
    if (candidate !== undefined && candidate !== null && candidate !== "") {
      return candidate;
    }
  }

  return sources.packageName;
};

/** The flags byte of a well-formed id, or null for anything else. */
export const readIdFlags = (id: string): number | null => {
  if (!ID_PATTERN.test(id)) {
    return null;
  }

  const first = id.slice(0, 2).replaceAll("-", "+").replaceAll("_", "/");

  return atob(`${first}==`).charCodeAt(0);
};

/** The alias id of a client reference, which the browser holds (8.2). */
export const aliasIdOf = (refId: string): string => `${refId}~d`;
