// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The host port (doc-3 section 3.1): what laroux-server's runtime gives the
 * rsc graph for each request. The runtime builds one HostContext per
 * request and never imports React.
 *
 * @module
 */

import type * as keyringTypes from "./keyring.ts";

/**
 * The response cache (section 11). Only public-scope responses are stored.
 */
export type CacheProvider = {
  get(key: string): Promise<Response | undefined>;
  put(
    key: string,
    response: Response,
    meta: {
      readonly tags: readonly string[];
      readonly maxAge: number;
      readonly swr: number;
    },
  ): Promise<void>;
  purge(target: {
    readonly tags?: readonly string[];
    readonly paths?: readonly string[];
  }): Promise<void>;
};

/** A session store (section 12); the data is the codec's bytes. */
export type SessionDriver = {
  get(id: string): Promise<Uint8Array | undefined>;
  set(id: string, data: Uint8Array, ttlSeconds: number): Promise<void>;
  delete(id: string): Promise<void>;
};

/** What a rate limiter answers for one request. */
export type RateLimitResult = {
  readonly allowed: boolean;
  /** When a refused caller may retry, for `Retry-After`. */
  readonly retryAfterSeconds: number;
};

/**
 * Counts requests per key (the peer address, section 3.2). On Workers it is
 * isolate-local in R1 (section 19).
 */
export type RateLimiter = {
  consume(key: string): Promise<RateLimitResult>;
};

/** What the host passes with every request. */
export type HostContext = {
  /** process.env on Node, the Worker env binding on Workers. */
  readonly env: Readonly<Record<string, string | undefined>>;
  /** Workers bindings (KV namespaces and others); empty on Node. */
  readonly bindings: Readonly<Record<string, unknown>>;
  readonly remoteAddr: string;
  readonly signal: AbortSignal;
  waitUntil(promise: Promise<unknown>): void;
  /** Null when the app runs without keys; sealing then throws. */
  readonly keyring: keyringTypes.Keyring | null;
  readonly cache: CacheProvider;
  readonly sessions: SessionDriver | undefined;
  readonly rateLimit: RateLimiter;
  readonly buildId: string;
};

/**
 * The `x-laroux-build` value: `<buildId>~<keyring fingerprint>` (doc-3
 * section 4.4), `<buildId>~` without a keyring.
 */
export const buildHeaderOf = (host: HostContext): string =>
  `${host.buildId}~${host.keyring?.fingerprint ?? ""}`;
