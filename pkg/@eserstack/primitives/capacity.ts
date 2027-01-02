// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Demand in a half-open interval using the capacity callback's units. */
export type Allocation = {
  readonly start: number;
  readonly end: number;
  readonly amount: number;
};
/** Return additive nonnegative capacity between two bounds. */
export type Capacity = (start: number, end: number) => number;
// Check every interval containing complete demands. The capacity callback must
// be additive and nonnegative, and use the same units as the allocations.
/** Check all constrained windows and compute the maximum total for one selected allocation. */
export const capacityPlan = (
  items: readonly Allocation[],
  capacity: Capacity,
  index: number,
): { headroom: number; overloaded: boolean } => {
  if (
    items.length > 512 ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= items.length
  )
    throw new RangeError("Invalid allocation selection");
  const selected = items[index];
  if (selected === undefined) throw new RangeError("Missing allocation");
  for (const item of items)
    if (
      !Number.isFinite(item.start) ||
      !Number.isFinite(item.end) ||
      item.end <= item.start ||
      !Number.isFinite(item.amount) ||
      item.amount < 0
    )
      throw new RangeError("Invalid allocation");
  const sorted = items.toSorted((a, b) => a.end - b.end);
  let headroom = Number.POSITIVE_INFINITY;
  let overloaded = false;
  for (const start of new Set(items.map((item) => item.start))) {
    let used = 0;
    for (const part of sorted) {
      if (part.start < start) continue;
      used += part.amount;
      const limit = capacity(start, part.end);
      if (!Number.isFinite(limit) || limit < 0 || !Number.isFinite(used))
        throw new RangeError("Invalid capacity");
      if (used > limit) overloaded = true;
      if (start <= selected.start && part.end >= selected.end)
        headroom = Math.min(headroom, limit - used + selected.amount);
    }
  }
  return { headroom: Math.max(0, headroom), overloaded };
};
