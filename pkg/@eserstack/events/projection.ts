// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Identify records, compare values and restrict deletions to observed scope. */
export type SnapshotPolicy<T, K> = {
  readonly key: (item: T) => K;
  readonly equal: (a: T, b: T) => boolean;
  readonly canRemove: (item: T) => boolean;
};
/** Plan creates, updates and removals. Duplicate keys in either snapshot throw. */
export const reconcile = <T, K>(
  current: readonly T[],
  desired: readonly T[],
  policy: SnapshotPolicy<T, K>,
): { create: T[]; update: { previous: T; next: T }[]; remove: T[] } => {
  const remaining = new Map<K, { item: T }>();
  const seen = new Set<K>();
  const create: T[] = [];
  const update: { previous: T; next: T }[] = [];
  const remove: T[] = [];
  for (const item of current) {
    const key = policy.key(item);
    if (remaining.has(key)) throw new Error("Duplicate current key");
    remaining.set(key, { item });
  }
  for (const next of desired) {
    const key = policy.key(next);
    if (seen.has(key)) throw new Error("Duplicate desired key");
    seen.add(key);
    const row = remaining.get(key);
    if (row === undefined) create.push(next);
    else if (!policy.equal(row.item, next))
      update.push({ previous: row.item, next });
    remaining.delete(key);
  }
  for (const { item } of remaining.values())
    if (policy.canRemove(item)) remove.push(item);
  return { create, update, remove };
};
/** An ordered mutation or erasure of named top-level fields. */
export type Change<T extends object> =
  | { readonly id: string; readonly kind: "create"; readonly value: T }
  | { readonly id: string; readonly kind: "update"; readonly value: Partial<T> }
  | {
      readonly id: string;
      readonly kind: "erase";
      readonly keys: readonly (keyof T)[];
    }
  | { readonly id: string; readonly kind: "delete" };
/** Replay state with field exclusions and IDs of inconsistent changes. */
export type Projection<T extends object> = {
  readonly rows: ReadonlyMap<string, Partial<T>>;
  readonly erased: ReadonlyMap<string, ReadonlySet<keyof T>>;
  readonly anomalies: readonly string[];
};
/** Apply changes in order. Missing targets and duplicate creates are recorded as anomalies. */
export const replay = <T extends object>(
  changes: Iterable<Change<T>>,
): Projection<T> => {
  const rows = new Map<string, Partial<T>>();
  const erased = new Map<string, Set<keyof T>>();
  const anomalies: string[] = [];
  for (const change of changes) {
    const { id } = change;
    if (rows.has(id) === (change.kind === "create")) {
      anomalies.push(id);
      continue;
    }
    if (change.kind === "delete") {
      rows.delete(id);
      erased.delete(id);
      continue;
    }
    const row: Partial<T> = { ...rows.get(id) };
    const hidden = erased.get(id) ?? new Set<keyof T>();
    if (change.kind === "erase") {
      for (const key of change.keys) {
        delete row[key];
        hidden.add(key);
      }
      rows.set(id, row);
    } else {
      for (const key of hidden)
        if (Object.hasOwn(change.value, key)) hidden.delete(key);
      rows.set(id, { ...row, ...change.value });
    }
    erased.set(id, hidden);
  }
  return { rows, erased, anomalies };
};
/** List differing record IDs, ignoring erased fields. Supply equality for nested values. */
export const drift = <T extends object>(
  state: Projection<T>,
  actual: ReadonlyMap<string, Partial<T>>,
  equal: (a: unknown, b: unknown) => boolean = Object.is,
): string[] => {
  const differences: string[] = [];
  for (const id of new Set([...state.rows.keys(), ...actual.keys()])) {
    const a = state.rows.get(id);
    const b = actual.get(id);
    if (a === undefined || b === undefined) {
      differences.push(id);
      continue;
    }
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<
      keyof T
    >) {
      if (state.erased.get(id)?.has(key) === true) continue;
      if (
        Object.hasOwn(a, key) !== Object.hasOwn(b, key) ||
        !equal(a[key], b[key])
      ) {
        differences.push(id);
        break;
      }
    }
  }
  return differences;
};
