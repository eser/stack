// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as events from "./projection.ts";
nodeTest.test("reconcile respects missing records outside the window", () => {
  const result = events.reconcile([1, 2], [3], {
    key: (x) => x,
    equal: Object.is,
    canRemove: (x) => x === 2,
  });
  assert.assertEquals(result, { create: [3], remove: [2], update: [] });
  assert.assertThrows(() =>
    events.reconcile([1, 1], [], {
      key: (x) => x,
      equal: Object.is,
      canRemove: () => true,
    }),
  );
});
nodeTest.test(
  "replay ignores erased keys and reports inconsistent histories",
  () => {
    const state = events.replay<{ a: number; b: number }>([
      { kind: "delete", id: "gone" },
      { kind: "create", id: "x", value: { a: 1, b: 2 } },
      { kind: "erase", id: "x", keys: ["a"] },
    ]);
    assert.assertEquals(state.anomalies, ["gone"]);
    assert.assertEquals(
      events.drift(state, new Map([["x", { a: 3, b: 2 }]])),
      [],
    );
    assert.assertEquals(events.drift(state, new Map([["x", { a: 3, b: 4 }]])), [
      "x",
    ]);
  },
);
