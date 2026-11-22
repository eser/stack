// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Sealed bound arguments (doc-3 section 6.3): the `seal` and `unseal`
 * runtime of the inline server function transform, and the opened form the
 * handler wrapper passes on.
 *
 * laroux never overrides `.bind`: React's reply decoder binds client-sent
 * arguments with it. Seals come only from compiled use sites
 * (`$$hoist.bind(null, seal([...], id))`) and `bindSealed`, and the handler
 * wrapper opens the first argument of every sealed-bound action before the
 * handler runs, so a forged plaintext argument fails with 400 on every path.
 *
 * @module
 */

import * as errors from "./errors.ts";
import * as requestStore from "./request-store.ts";
import * as seal from "./seal.ts";

/**
 * What an opened seal is passed on as: an empty frozen object only the
 * wrapper creates. The brand exists in the type only.
 */
export type OpenedSeal = { readonly "laroux.openedSeal": true };

const opened = new WeakMap<object, { id: string; values: unknown[] }>();

const isJsonValue = (value: unknown, depth: number): boolean => {
  if (depth > 64) {
    return false;
  }

  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return true;
  }

  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  if (Array.isArray(value)) {
    return value.every((item) => isJsonValue(item, depth + 1));
  }

  if (typeof value !== "object") {
    return false;
  }

  const prototype: unknown = Object.getPrototypeOf(value);

  return (
    (prototype === Object.prototype || prototype === null) &&
    Object.values(value).every((item) => isJsonValue(item, depth + 1))
  );
};

/**
 * Seals the values an inline server function captured, bound to its id.
 * Runs during a render: the expiry follows the request (none in cacheable
 * output), and a prerender records the kid for laroux-build-keys.json. The
 * values must be JSON values.
 */
export const sealBound = async (
  values: readonly unknown[],
  id: string,
): Promise<string> => {
  const state = requestStore.currentRequest("rsc");
  const keyring = state.host.keyring;

  if (keyring === null) {
    throw new errors.StartupError(
      "sealing a bound argument needs LAROUX_KEYS or LAROUX_SECRET",
    );
  }

  if (!Array.isArray(values) || !isJsonValue(values, 0)) {
    throw new TypeError(
      `laroux: the values sealed for ${id} must be JSON values (strings, finite numbers, booleans, null, arrays and plain objects)`,
    );
  }

  state.kidsUsed?.add(keyring.activeKid);

  return await seal.sealText(keyring, JSON.stringify(values), {
    purpose: "bound",
    id,
    exp: seal.sealExpiry({
      now: state.now,
      cacheable: state.cacheable,
      ...(state.sealTtlMs === null ? {} : { ttlMs: state.sealTtlMs }),
    }),
  });
};

/** Opens a seal of an id; throws a SealError and records it on the request. */
export const openBound = async (
  state: requestStore.RequestState,
  sealed: unknown,
  id: string,
): Promise<unknown[]> => {
  try {
    const keyring = state.host.keyring;

    if (keyring === null) {
      throw new errors.SealError("unknown-kid");
    }

    const text = await seal.unsealText(keyring, sealed, {
      purpose: "bound",
      id,
      now: state.now,
    });
    const values: unknown = JSON.parse(text);

    if (!Array.isArray(values)) {
      throw new errors.SealError("tampered");
    }

    return values;
  } catch (error) {
    if (error instanceof errors.SealError) {
      state.sealFailure ??= error;
    }

    throw error;
  }
};

/** The opened form of a seal, which `unsealBound` accepts for that id. */
export const openedSeal = (id: string, values: unknown[]): OpenedSeal => {
  const token = Object.freeze(Object.create(null)) as OpenedSeal;

  opened.set(token, { id, values });

  return token;
};

/**
 * The values of a sealed bound argument, for the hoisted function: the
 * opened form the handler wrapper passed, or, for a direct call on the
 * server, the seal itself or a promise of it.
 */
export const unsealBound = async (
  sealed: unknown,
  id: string,
): Promise<unknown[]> => {
  if (typeof sealed === "object" && sealed !== null) {
    const known = opened.get(sealed);

    if (known !== undefined) {
      if (known.id !== id) {
        throw new errors.SealError("tampered");
      }

      return known.values;
    }
  }

  return await openBound(requestStore.currentRequest("rsc"), await sealed, id);
};
