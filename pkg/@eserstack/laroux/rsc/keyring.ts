// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The runtime keyring (doc-3 section 6.2): `LAROUX_KEYS="kid1:base64,..."`,
 * the first key active and the others still verifying, or `LAROUX_SECRET` as
 * a one-key shorthand. Each purpose gets its own HKDF-SHA256 subkey per kid,
 * so a value sealed for one purpose never opens as another. The keys are
 * read at run time from the env the host passes and never leave this module.
 *
 * @module
 */

import * as base64url from "./base64url.ts";
import * as errors from "./errors.ts";

/** What a subkey is for. */
export type KeyPurpose =
  | "bound"
  | "flash"
  | "island-sign"
  | "island-seal"
  | "session";

/**
 * The keys of a process or isolate. Raw key bytes never leave it: callers
 * get WebCrypto keys derived for one purpose.
 */
export type Keyring = {
  /** The kid new seals and MACs use: the first one listed. */
  readonly activeKid: string;
  /** Every kid, in the listed order. */
  readonly kids: readonly string[];
  /**
   * A short hash of the kids, which are not secret. It goes into
   * `x-laroux-build`, so adding or retiring a kid without a rebuild still
   * lets an open page reload once (L-S7).
   */
  readonly fingerprint: string;
  has(kid: string): boolean;
  /** The AES-256-GCM subkey of a kid and purpose. */
  aesKey(kid: string, purpose: KeyPurpose): Promise<CryptoKey>;
  /** The HMAC-SHA-256 subkey of a kid and purpose. */
  hmacKey(kid: string, purpose: KeyPurpose): Promise<CryptoKey>;
};

/** The env names the keyring reads. */
export const KEYRING_ENV = {
  keyList: "LAROUX_KEYS",
  singleKey: "LAROUX_SECRET",
} as const;

/** The kid `LAROUX_SECRET` gets. */
export const SECRET_KID = "default";

const KID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;

const MIN_KEY_BYTES = 32;

/** Variables of the old pipeline, with what replaces each. */
const DROPPED_ENV: readonly { readonly name: string; readonly use: string }[] =
  [
    { name: "LAROUX_ACTIONS_SECRET", use: KEYRING_ENV.singleKey },
    { name: "LAROUX_ACTIONS_KEYS", use: KEYRING_ENV.keyList },
    { name: "LAROUX_SECRET_PREVIOUS", use: KEYRING_ENV.keyList },
  ];

/** Tells a kid a token's kid field can hold from anything else. */
export const isKid = (value: string): boolean => KID_PATTERN.test(value);

const fingerprintOf = (kids: readonly string[]): string => {
  const text = [...kids].sort().join(",");
  // FNV-1a: the kids are public, so this only has to change when they do.
  let hash = 0x811c9dc5;

  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0;
  }

  return hash.toString(36);
};

/**
 * Parses `kid1:base64key,kid2:base64key`. A kid is 1 to 32 characters of
 * `A-Za-z0-9_-`, named once; a key is canonical base64 of at least 32 bytes.
 * Errors name the entry or the kid, never the key (L-S7).
 */
export const parseKeys = (
  text: string,
  variable: string = KEYRING_ENV.keyList,
): ReadonlyMap<string, Uint8Array> => {
  const keys = new Map<string, Uint8Array>();

  for (const [index, entry] of text.split(",").entries()) {
    const colon = entry.indexOf(":");
    const kid = colon === -1 ? "" : entry.slice(0, colon);

    if (!isKid(kid)) {
      throw new errors.KeyringError(
        `entry ${index + 1} of ${variable} needs a kid of 1 to 32 letters, digits, "-" or "_" before ":"`,
      );
    }

    if (keys.has(kid)) {
      throw new errors.KeyringError(`${variable} names the kid ${kid} twice`);
    }

    const key = base64url.decodeBase64(entry.slice(colon + 1));

    if (key === null) {
      throw new errors.KeyringError(
        `the key of the kid ${kid} in ${variable} is not canonical base64`,
      );
    }

    if (key.length < MIN_KEY_BYTES) {
      throw new errors.KeyringError(
        `the key of the kid ${kid} in ${variable} is shorter than ${MIN_KEY_BYTES} bytes`,
      );
    }

    keys.set(kid, key);
  }

  return keys;
};

/** Builds a keyring from parsed keys; the first one is active. */
export const createKeyring = (
  keys: ReadonlyMap<string, Uint8Array>,
): Keyring => {
  const kids = [...keys.keys()];
  const activeKid = kids[0];

  if (activeKid === undefined) {
    throw new errors.KeyringError("a keyring needs at least one key");
  }

  // The raw bytes are copied so the caller's buffers can be cleared.
  const raw = new Map([...keys].map(([kid, key]) => [kid, key.slice()]));
  const derived = new Map<string, Promise<CryptoKey>>();

  const derive = async (
    kid: string,
    purpose: KeyPurpose,
    algorithm: "AES-GCM" | "HMAC",
  ): Promise<CryptoKey> => {
    const key = raw.get(kid);

    if (key === undefined) {
      throw new errors.SealError("unknown-kid");
    }

    const base = await crypto.subtle.importKey("raw", key, "HKDF", false, [
      "deriveKey",
    ]);
    const params = {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(0),
      info: new TextEncoder().encode(`laroux/${purpose}/v1`),
    };

    return algorithm === "HMAC"
      ? await crypto.subtle.deriveKey(
          params,
          base,
          { name: "HMAC", hash: "SHA-256", length: 256 },
          false,
          ["sign", "verify"],
        )
      : await crypto.subtle.deriveKey(
          params,
          base,
          { name: "AES-GCM", length: 256 },
          false,
          ["encrypt", "decrypt"],
        );
  };

  const cached = (
    kid: string,
    purpose: KeyPurpose,
    algorithm: "AES-GCM" | "HMAC",
  ): Promise<CryptoKey> => {
    const cacheKey = `${kid}\0${purpose}\0${algorithm}`;
    let key = derived.get(cacheKey);

    if (key === undefined) {
      key = derive(kid, purpose, algorithm);
      // A failed derivation is not cached, so a later call retries it.
      key.catch(() => derived.delete(cacheKey));
      derived.set(cacheKey, key);
    }

    return key;
  };

  return Object.freeze({
    activeKid,
    kids: Object.freeze(kids),
    fingerprint: fingerprintOf(kids),
    has: (kid: string): boolean => raw.has(kid),
    aesKey: (kid: string, purpose: KeyPurpose): Promise<CryptoKey> =>
      cached(kid, purpose, "AES-GCM"),
    hmacKey: (kid: string, purpose: KeyPurpose): Promise<CryptoKey> =>
      cached(kid, purpose, "HMAC"),
  });
};

export type KeyringEnvOptions = {
  /** `"development"` allows dev keys. */
  readonly mode: "development" | "production";
  /**
   * The text of `.laroux/dev-keys` (the LAROUX_KEYS format), which the dev
   * server reads and passes; refused outside development.
   */
  readonly devKeys?: string | null;
};

const fromEnv = (
  env: Readonly<Record<string, string | undefined>>,
  options: KeyringEnvOptions,
): Keyring | null => {
  for (const dropped of DROPPED_ENV) {
    if (env[dropped.name] !== undefined) {
      throw new errors.KeyringError(
        `${dropped.name} is no longer read; move its keys to ${dropped.use}`,
      );
    }
  }

  const keys = env[KEYRING_ENV.keyList];
  const secret = env[KEYRING_ENV.singleKey];
  const devKeys = options.devKeys ?? null;

  if (devKeys !== null && options.mode !== "development") {
    throw new errors.KeyringError(
      "dev keys are refused outside development; set LAROUX_KEYS",
    );
  }

  if (keys !== undefined && keys !== "" && secret !== undefined) {
    throw new errors.KeyringError(
      `set ${KEYRING_ENV.keyList} or ${KEYRING_ENV.singleKey}, not both`,
    );
  }

  if (keys !== undefined && keys !== "") {
    return createKeyring(parseKeys(keys));
  }

  if (secret !== undefined && secret !== "") {
    return createKeyring(
      parseKeys(`${SECRET_KID}:${secret}`, KEYRING_ENV.singleKey),
    );
  }

  return devKeys === null ? null : createKeyring(parseKeys(devKeys));
};

// One process or isolate reads one env, so the last keyring is the cache.
let last: { readonly source: string; readonly keyring: Keyring | null } | null =
  null;

/**
 * The keyring of an env: process.env on Node, the Worker env on Workers.
 * Returns null when neither variable is set and no dev keys are given;
 * whether that may serve is the startup check's call
 * (`assertKeyringReady`). The keyring is cached per process or isolate
 * until the variables change.
 */
export const keyringFromEnv = (
  env: Readonly<Record<string, string | undefined>>,
  options: KeyringEnvOptions,
): Keyring | null => {
  const source = JSON.stringify([
    env[KEYRING_ENV.keyList] ?? null,
    env[KEYRING_ENV.singleKey] ?? null,
    options.mode,
    options.devKeys ?? null,
    DROPPED_ENV.map((dropped) => env[dropped.name] !== undefined),
  ]);

  if (last?.source === source) {
    return last.keyring;
  }

  const keyring = fromEnv(env, options);

  last = { source, keyring };

  return keyring;
};
