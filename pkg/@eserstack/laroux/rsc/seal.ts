// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Sealing and MACs on the keyring (doc-3 section 6.3), WebCrypto only.
 *
 * A sealed value is `<kid>.<exp>.<base64url(iv + ciphertext)>`: AES-256-GCM
 * with a 12-byte random IV under the purpose's subkey, and the purpose, the
 * id, the kid and the expiry as additional data. The expiry is checked after
 * decryption, so an edited expiry is a forgery (400), not a stale seal
 * (409). MACs are HMAC-SHA-256 and are checked by `crypto.subtle.verify`
 * alone, never compared in JavaScript.
 *
 * @module
 */

import * as base64url from "./base64url.ts";
import * as errors from "./errors.ts";
import type * as keyringTypes from "./keyring.ts";

const IV_BYTES = 12;
const TAG_BYTES = 16;
const EXP_PATTERN = /^(0|[1-9][0-9]{0,15})$/;
const KID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;

/** Thirty days, the default `sealed.dynamicTtl`. */
export const DEFAULT_SEAL_TTL_MS: number = 30 * 24 * 60 * 60 * 1000;

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

const additionalData = (
  purpose: keyringTypes.KeyPurpose,
  id: string,
  kid: string,
  exp: string,
): Uint8Array<ArrayBuffer> =>
  encoder.encode(`${purpose}\0${id}\0${kid}\0${exp}`);

export type SealOptions = {
  readonly purpose: keyringTypes.KeyPurpose;
  /** What the seal is bound to: an action id, a cookie name, an island id. */
  readonly id: string;
  /**
   * Milliseconds since the epoch after which the seal answers 409 expired,
   * or 0 for none, which cacheable output uses (section 6.4).
   */
  readonly exp: number;
};

/** Seals text under the active kid. */
export const sealText = async (
  keyring: keyringTypes.Keyring,
  text: string,
  options: SealOptions,
): Promise<string> => {
  if (!Number.isSafeInteger(options.exp) || options.exp < 0) {
    throw new RangeError(
      `a seal expiry must be 0 or a time, got ${options.exp}`,
    );
  }

  const kid = keyring.activeKid;
  const exp = String(options.exp);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv,
        additionalData: additionalData(options.purpose, options.id, kid, exp),
      },
      await keyring.aesKey(kid, options.purpose),
      encoder.encode(text),
    ),
  );
  const blob = new Uint8Array(IV_BYTES + ciphertext.length);

  blob.set(iv);
  blob.set(ciphertext, IV_BYTES);

  return `${kid}.${exp}.${base64url.encodeBase64Url(blob)}`;
};

export type UnsealOptions = {
  readonly purpose: keyringTypes.KeyPurpose;
  readonly id: string;
  /** The current time in milliseconds since the epoch. */
  readonly now: number;
};

/**
 * Opens a sealed value. Throws a SealError: 400 for a value that is not a
 * seal, is malformed or does not authenticate, 409 for a kid the keyring
 * lacks or an expired seal.
 */
export const unsealText = async (
  keyring: keyringTypes.Keyring,
  sealed: unknown,
  options: UnsealOptions,
): Promise<string> => {
  if (typeof sealed !== "string") {
    throw new errors.SealError("plaintext");
  }

  const parts = sealed.split(".");
  const [kid, exp, blobText] = parts;

  if (
    parts.length !== 3 ||
    kid === undefined ||
    exp === undefined ||
    blobText === undefined ||
    !KID_PATTERN.test(kid) ||
    !EXP_PATTERN.test(exp)
  ) {
    throw new errors.SealError("format");
  }

  const blob = base64url.decodeBase64Url(blobText);

  if (blob === null || blob.length < IV_BYTES + TAG_BYTES) {
    throw new errors.SealError("format");
  }

  if (!keyring.has(kid)) {
    throw new errors.SealError("unknown-kid");
  }

  let plain: ArrayBuffer;

  try {
    plain = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: blob.slice(0, IV_BYTES),
        additionalData: additionalData(options.purpose, options.id, kid, exp),
      },
      await keyring.aesKey(kid, options.purpose),
      blob.slice(IV_BYTES),
    );
  } catch {
    throw new errors.SealError("tampered");
  }

  const expiry = Number(exp);

  if (expiry !== 0 && expiry < options.now) {
    throw new errors.SealError("expired");
  }

  try {
    return decoder.decode(plain);
  } catch {
    throw new errors.SealError("tampered");
  }
};

export type MacOptions = {
  readonly purpose: keyringTypes.KeyPurpose;
  /** The kid to sign or verify with; signing defaults to the active one. */
  readonly kid?: string;
};

/** Signs bytes: `<kid>.<base64url(HMAC-SHA-256)>`. */
export const signBytes = async (
  keyring: keyringTypes.Keyring,
  data: Uint8Array<ArrayBuffer>,
  options: MacOptions,
): Promise<string> => {
  const kid = options.kid ?? keyring.activeKid;
  const mac = new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      await keyring.hmacKey(kid, options.purpose),
      data,
    ),
  );

  return `${kid}.${base64url.encodeBase64Url(mac)}`;
};

/**
 * Verifies a `<kid>.<mac>` signature over bytes. Throws a SealError: 400 for
 * a malformed or wrong MAC, 409 for a kid the keyring lacks. The MAC is
 * decoded canonically and checked by WebCrypto.
 */
export const verifyBytes = async (
  keyring: keyringTypes.Keyring,
  data: Uint8Array<ArrayBuffer>,
  signature: string,
  options: { readonly purpose: keyringTypes.KeyPurpose },
): Promise<void> => {
  const dot = signature.indexOf(".");
  const kid = signature.slice(0, dot);
  const mac =
    dot === -1 ? null : base64url.decodeBase64Url(signature.slice(dot + 1));

  if (!KID_PATTERN.test(kid) || mac === null || mac.length !== 32) {
    throw new errors.SealError("format");
  }

  if (!keyring.has(kid)) {
    throw new errors.SealError("unknown-kid");
  }

  const ok = await crypto.subtle.verify(
    "HMAC",
    await keyring.hmacKey(kid, options.purpose),
    mac.slice(),
    data,
  );

  if (!ok) {
    throw new errors.SealError("tampered");
  }
};

/**
 * The expiry a seal made now gets (sections 6.3 and 6.4): none in cacheable
 * output, which a CDN may serve after any TTL, otherwise the render time
 * plus the dynamic TTL.
 */
export const sealExpiry = (options: {
  readonly now: number;
  readonly cacheable: boolean;
  readonly ttlMs?: number;
}): number =>
  options.cacheable ? 0 : options.now + (options.ttlMs ?? DEFAULT_SEAL_TTL_MS);
