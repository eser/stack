// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Test support: keys and a host context with inert ports. */

import type * as hostTypes from "../host.ts";
import type * as keyringTypes from "../keyring.ts";

/** A canonical base64 key of 32 bytes, all set to `byte`. */
export const testKey = (byte: number): string =>
  btoa(String.fromCharCode(...new Uint8Array(32).fill(byte)));

/** A host context whose cache, sessions and rate limiter do nothing. */
export const createTestHost = (
  keyring: keyringTypes.Keyring | null,
  buildId = "build-1",
): hostTypes.HostContext => ({
  env: {},
  bindings: {},
  remoteAddr: "127.0.0.1",
  signal: new AbortController().signal,
  waitUntil: () => {},
  keyring,
  cache: {
    get: () => Promise.resolve(undefined),
    put: () => Promise.resolve(),
    purge: () => Promise.resolve(),
  },
  sessions: undefined,
  rateLimit: {
    consume: () => Promise.resolve({ allowed: true, retryAfterSeconds: 0 }),
  },
  buildId,
});
