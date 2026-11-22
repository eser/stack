// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The request store (doc-3 section 3.1): one AsyncLocalStorage per
 * environment bundle, registered under
 * `globalThis[Symbol.for("laroux.requestStore:" + env)]` with env `rsc` or
 * `ssr`. Each environment's laroux module registers it once when it loads,
 * so a second copy of laroux in the same bundle (a doubled install) throws
 * at load instead of rendering with a store that holds no request.
 *
 * @module
 */

import * as asyncHooks from "node:async_hooks";
import * as errors from "./errors.ts";
import type * as hostTypes from "./host.ts";

/** The bundle a store belongs to. */
export type RequestEnvironment = "rsc" | "ssr";

/** `public` output may be cached and shared (section 6.4). */
export type RequestScope = "private" | "public";

/** What `getActionResult` returns for a no-JS post (section 7.3). */
export type ActionResult =
  | { readonly data: unknown }
  | { readonly error: unknown };

/** What an action changed, which the envelope reports (section 4.2). */
export type RequestEffects = {
  /** The response carries a refreshed tree. */
  refresh: boolean;
  readonly invalidateTags: Set<string>;
  readonly invalidatePaths: Set<string>;
};

/** The state of one request in the rsc or ssr graph. */
export type RequestState = {
  readonly request: Request;
  readonly url: URL;
  /** The page path, without the `/_.rsc` or endpoint suffix. */
  readonly pagePath: string;
  readonly host: hostTypes.HostContext;
  readonly dev: boolean;
  /** The request's one clock read, in milliseconds since the epoch. */
  readonly now: number;
  scope: RequestScope;
  /** Output may be served from a cache, so seals get no expiry. */
  cacheable: boolean;
  /** Cookie and session writes are allowed: actions, route.ts, proxy.ts. */
  writes: boolean;
  /** The running action is `concurrency: "parallel"`. */
  parallel: boolean;
  readonly effects: RequestEffects;
  /** What pre and post middleware added (`getActionContext`). */
  actionContext: Readonly<Record<string, unknown>>;
  /** No-JS action results by action id. */
  readonly actionResults: Map<string, ActionResult>;
  /** Set-Cookie values the request APIs wrote. */
  readonly setCookies: string[];
  /** Kids seals used, recorded while prerendering for laroux-build-keys.json. */
  readonly kidsUsed: Set<string> | null;
  /** `sealed.dynamicTtl` in milliseconds. */
  readonly sealTtlMs: number | null;
  /**
   * The first seal that failed to open in this request. Dispatch answers
   * with it even when app code caught the error.
   */
  sealFailure: errors.SealError | null;
};

export type RequestStateInit = {
  readonly request: Request;
  readonly host: hostTypes.HostContext;
  readonly dev?: boolean;
  readonly pagePath?: string;
  readonly now?: number;
  readonly scope?: RequestScope;
  readonly cacheable?: boolean;
  readonly writes?: boolean;
  readonly kidsUsed?: Set<string> | null;
  readonly sealTtlMs?: number | null;
};

/** A fresh request state. */
export const createRequestState = (init: RequestStateInit): RequestState => {
  const url = new URL(init.request.url);

  return {
    request: init.request,
    url,
    pagePath: init.pagePath ?? url.pathname,
    host: init.host,
    dev: init.dev ?? false,
    now: init.now ?? Date.now(),
    scope: init.scope ?? "private",
    cacheable: init.cacheable ?? false,
    writes: init.writes ?? false,
    parallel: false,
    effects: {
      refresh: false,
      invalidateTags: new Set(),
      invalidatePaths: new Set(),
    },
    actionContext: Object.freeze({}),
    actionResults: new Map(),
    setCookies: [],
    kidsUsed: init.kidsUsed ?? null,
    sealTtlMs: init.sealTtlMs ?? null,
    sealFailure: null,
  };
};

/** One environment's store. */
export type RequestStore = {
  readonly environment: RequestEnvironment;
  run<T>(state: RequestState, fn: () => T): T;
  get(): RequestState | undefined;
};

/** The global key a store is registered under. */
export const requestStoreKey = (environment: RequestEnvironment): symbol =>
  Symbol.for(`laroux.requestStore:${environment}`);

/**
 * Registers the store of an environment. Throws a StartupError when one is
 * already registered there: two copies of laroux in one bundle.
 */
export const registerRequestStore = (
  environment: RequestEnvironment,
): RequestStore => {
  const key = requestStoreKey(environment);

  if (Object.hasOwn(globalThis, key)) {
    throw new errors.StartupError(
      `the ${environment} request store is registered twice, so two copies of @eserstack/laroux are bundled; dedupe the install so one copy serves the app`,
    );
  }

  const storage = new asyncHooks.AsyncLocalStorage<RequestState>();
  const store: RequestStore = Object.freeze({
    environment,
    run: <T>(state: RequestState, fn: () => T): T => storage.run(state, fn),
    get: (): RequestState | undefined => storage.getStore(),
  });

  Object.defineProperty(globalThis, key, {
    value: store,
    configurable: true,
    enumerable: false,
    writable: false,
  });

  return store;
};

/** The registered store of an environment, or null. */
export const requestStoreOf = (
  environment: RequestEnvironment,
): RequestStore | null => {
  const store: unknown = Reflect.get(globalThis, requestStoreKey(environment));

  return store === undefined ? null : (store as RequestStore);
};

/**
 * The state of the current request. Throws when the environment has no
 * store or the caller runs outside a request.
 */
export const currentRequest = (
  environment: RequestEnvironment = "rsc",
): RequestState => {
  const state = requestStoreOf(environment)?.get();

  if (state === undefined) {
    throw new Error(
      `laroux: no request is running in the ${environment} graph; call this during a request`,
    );
  }

  return state;
};

/** Something an action did that changes what the page shows. */
export type RequestEffect =
  | { readonly kind: "refresh" }
  | { readonly kind: "cookie" }
  | {
      readonly kind: "invalidate";
      readonly tags?: readonly string[];
      readonly paths?: readonly string[];
    };

const effectName = (effect: RequestEffect): string => {
  if (effect.kind === "refresh") {
    return "refresh()";
  }

  return effect.kind === "cookie"
    ? "a cookie or session change"
    : "revalidatePath, revalidateTag or updateTag";
};

/**
 * Records an effect (sections 4.2 and 7.4). In a serial action every effect
 * refreshes the tree, and invalidations are listed too. A parallel action
 * can never return a tree: in dev the effect throws, in production it
 * becomes an invalidation of what it names, or of the page for refresh and
 * cookie changes.
 */
export const recordEffect = (
  state: RequestState,
  effect: RequestEffect,
): void => {
  if (state.parallel && state.dev) {
    throw new Error(
      `laroux: ${effectName(effect)} in a parallel action; a parallel action never returns a tree, so make it serial or drop the call`,
    );
  }

  if (effect.kind === "invalidate") {
    for (const tag of effect.tags ?? []) {
      state.effects.invalidateTags.add(tag);
    }

    for (const path of effect.paths ?? []) {
      state.effects.invalidatePaths.add(path);
    }
  } else if (state.parallel) {
    state.effects.invalidatePaths.add(state.pagePath);
  }

  if (!state.parallel) {
    state.effects.refresh = true;
  }
};
