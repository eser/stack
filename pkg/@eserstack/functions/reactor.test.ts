// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as machine from "./reactor.ts";
nodeTest.test("effects are explicit and both clocks read once", async () => {
  let ticks = 0;
  const step = machine.reactor<number, number, number>(
    (state, action, time) => ({
      state: state + action,
      effects: [time.wall, time.monotonic],
    }),
    { wall: () => ++ticks, monotonic: () => ++ticks },
  );
  const result = step(3, 4);
  assert.assertEquals(result, { state: 7, effects: [1, 2] });
  assert.assertEquals(
    await machine.runEffects(
      result.effects,
      (x) => Promise.resolve(x + 1),
      new AbortController().signal,
    ),
    [2, 3],
  );
  await assert.assertRejects(() =>
    machine.runEffects(
      result.effects,
      (x) => Promise.resolve(x),
      AbortSignal.abort(),
    ),
  );
});
