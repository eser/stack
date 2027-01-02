// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as assert from "eser/core/test-kit/assert";
import * as functions from "eser/core/functions";
const step = functions.reactor<number, number, number>(
  (state, event, time) => ({
    state: state + event,
    effects: [time.wall, time.monotonic],
  }),
  { wall: () => 1000, monotonic: () => 20 },
);
const result = step(3, 4);
assert.assertEquals(result.state, 7);
const observed = await functions.runEffects(
  result.effects,
  (value) => Promise.resolve(value),
  new AbortController().signal,
);
assert.assertEquals(observed, [1000, 20]);
