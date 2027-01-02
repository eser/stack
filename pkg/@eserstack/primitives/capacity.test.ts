// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as calendar from "./calendar.ts";
nodeTest.test("capacity checks nested and enclosing windows", () => {
  const items = [
    { start: 0, end: 2, amount: 3 },
    { start: 1, end: 2, amount: 2 },
  ];
  assert.assertEquals(
    calendar.capacityPlan(items, (a, b) => (b - a) * 2, 0),
    { headroom: 2, overloaded: true },
  );
});
