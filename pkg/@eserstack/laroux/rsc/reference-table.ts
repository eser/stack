// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The server reference table and what Flight resolves ids through (doc-3
 * sections 7.1 and 7.4, L-S1 SA3).
 *
 * A table alone is not enough: React retries a missing `id#name` as `id`
 * with the export `name`, so with a whole-module require `<id>#<other>`
 * reached another export, and `<id>#` or `<id>#*` decoded to the module
 * object. The server manifest is therefore a Proxy that throws for any key
 * that is not a well-formed own id, and the require answers a memoized
 * promise of a null-prototype module that holds only the registered export.
 * Unknown ids never import a module.
 *
 * @module
 */

import * as flight from "./flight.ts";

/** One server function the build registered. */
export type ServerReferenceEntry = {
  /** The export of the loaded module that holds the function. */
  readonly exportName: string;
  /** Imports the module; only called for a known id. */
  load(): Promise<Readonly<Record<string, unknown>>>;
};

/** Ids to entries; frozen, with a null prototype. */
export type ReferenceTable = Readonly<Record<string, ServerReferenceEntry>>;

const ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

/** Tells an id (22 base64url characters) from anything else. */
export const isWellFormedId = (value: unknown): value is string =>
  typeof value === "string" && ID_PATTERN.test(value);

/**
 * Builds the frozen, null-prototype table. Throws for an id that is not
 * well-formed or appears twice.
 */
export const createReferenceTable = (
  entries: Iterable<readonly [string, ServerReferenceEntry]>,
): ReferenceTable => {
  const table: Record<string, ServerReferenceEntry> = Object.create(null);

  for (const [id, entry] of entries) {
    if (!isWellFormedId(id)) {
      throw new TypeError(
        `laroux: ${JSON.stringify(id)} is not a server reference id`,
      );
    }

    if (Object.hasOwn(table, id)) {
      throw new TypeError(`laroux: the server reference ${id} is listed twice`);
    }

    table[id] = Object.freeze({
      exportName: entry.exportName,
      load: entry.load,
    });
  }

  return Object.freeze(table);
};

/** The entry of an id, or null; never reads the prototype chain. */
export const lookupReference = (
  table: ReferenceTable,
  id: unknown,
): ServerReferenceEntry | null => {
  if (!isWellFormedId(id) || !Object.hasOwn(table, id)) {
    return null;
  }

  return table[id] ?? null;
};

/** What Flight reads for an id: the require id, no chunks, async. */
export type ServerManifestEntry = {
  readonly id: string;
  readonly chunks: readonly string[];
  readonly name: string;
  readonly async: true;
};

/**
 * The serverManifest decodeReply and decodeAction get: a Proxy over the
 * table that throws for any key that is not a well-formed own id, so
 * React's `id#name` fallback never runs.
 */
export const createServerManifest = (
  table: ReferenceTable,
): Readonly<Record<string, ServerManifestEntry>> => {
  const entries: Record<string, ServerManifestEntry> = Object.create(null);

  for (const id of Object.keys(table)) {
    const entry = table[id];

    if (entry !== undefined) {
      entries[id] = Object.freeze({
        id,
        chunks: Object.freeze([]),
        name: entry.exportName,
        async: true,
      });
    }
  }

  return new Proxy(Object.freeze(entries), {
    get(target, key) {
      if (typeof key !== "string" || lookupReference(table, key) === null) {
        throw new Error(
          `laroux: no server reference ${JSON.stringify(String(key))}`,
        );
      }

      return target[key];
    },
  });
};

/** Wraps a loaded server function: the handler wrapper of dispatch. */
export type HandlerWrapper = (
  fn: (...args: unknown[]) => unknown,
  id: string,
) => (...args: unknown[]) => unknown;

/**
 * Flight's `__webpack_require__` for the rsc graph: a memoized promise of a
 * null-prototype module holding the one export, wrapped. React marks the
 * promise's status itself on its second call. Throws for an unknown id
 * without importing anything; rejects when the export is not a function
 * registered under that id.
 */
export const createServerRequire = (
  table: ReferenceTable,
  wrap: HandlerWrapper = (fn) => fn,
): ((id: unknown) => Promise<Readonly<Record<string, unknown>>>) => {
  const loaded = new Map<string, Promise<Readonly<Record<string, unknown>>>>();

  return (id: unknown) => {
    const entry = lookupReference(table, id);

    if (entry === null || typeof id !== "string") {
      throw new Error(
        `laroux: unknown server reference ${JSON.stringify(String(id))}`,
      );
    }

    let module = loaded.get(id);

    if (module === undefined) {
      module = entry.load().then((exports) => {
        const fn: unknown = Object.hasOwn(exports, entry.exportName)
          ? exports[entry.exportName]
          : undefined;

        if (typeof fn !== "function") {
          throw new TypeError(
            `laroux: the server reference ${id} is not a function`,
          );
        }

        const marked = fn as { $$typeof?: unknown; $$id?: unknown };

        if (
          marked.$$typeof !== flight.SERVER_REFERENCE_TAG ||
          marked.$$id !== id
        ) {
          throw new TypeError(
            `laroux: the export behind ${id} is not registered under that id`,
          );
        }

        const one: Record<string, unknown> = Object.create(null);

        one[entry.exportName] = wrap(fn as (...args: unknown[]) => unknown, id);

        return Object.freeze(one);
      });
      // A failed load is not cached, so a later request retries it.
      module.catch(() => loaded.delete(id));
      loaded.set(id, module);
    }

    return module;
  };
};

/** Flight's `__webpack_chunk_load__`: the rsc graph is fully bundled. */
export const loadServerChunk = (): Promise<void> => Promise.resolve();
