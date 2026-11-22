// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Unpadded base64url, decoded canonically only (doc-3 section 6.3). The last
 * character of an unpadded field carries unused bits, so without the
 * re-encode check several spellings decode to the same bytes; L-S7 verified
 * four spellings of each signed token's MAC.
 *
 * @module
 */

const ALPHABET = /^[A-Za-z0-9_-]*$/;

/** Encodes bytes as unpadded base64url. */
export const encodeBase64Url = (bytes: Uint8Array): string => {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
};

/**
 * Decodes unpadded base64url, or returns null for text that is not the
 * canonical encoding of its bytes.
 */
export const decodeBase64Url = (text: string): Uint8Array | null => {
  if (!ALPHABET.test(text) || text.length % 4 === 1) {
    return null;
  }

  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));

  return encodeBase64Url(bytes) === text ? bytes : null;
};

/**
 * Decodes padded standard base64, or returns null for text that is not the
 * canonical encoding of its bytes.
 */
export const decodeBase64 = (text: string): Uint8Array | null => {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(text) || text.length % 4 !== 0) {
    return null;
  }

  let binary: string;

  try {
    binary = atob(text);
  } catch {
    return null;
  }

  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  let check = "";

  for (const byte of bytes) {
    check += String.fromCharCode(byte);
  }

  return btoa(check) === text ? bytes : null;
};
