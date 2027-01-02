// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as assert from "eser/core/test-kit/assert";
import * as events from "eser/core/events";
const change = events.projection.reconcile([1, 2], [3], {
  key: (id) => id,
  equal: Object.is,
  canRemove: (id) => id === 2,
});
assert.assertEquals(change, { create: [3], remove: [2], update: [] });
const state = events.projection.replay<{ name: string }>([
  { kind: "create", id: "3", value: { name: "Ada" } },
]);
assert.assertEquals(
  events.projection.drift(state, new Map([["3", { name: "Ada" }]])),
  [],
);
