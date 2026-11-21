// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Runs `step` on each item in order, each call after the previous one
 * settled. Plugin hooks and builds run this way because each may read what
 * the previous one did.
 */
export const inSequence = async <T>(
  items: Iterable<T>,
  step: (item: T) => unknown,
): Promise<void> => {
  for (const item of items) {
    // oxlint-disable-next-line no-await-in-loop -- ordered on purpose
    await step(item);
  }
};
