// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as assert from "eser/core/test-kit/assert";
import * as graphs from "eser/core/graphs";
import * as calendar from "eser/core/calendar";
const available = calendar.workingTime({
  from: "2027-01-04",
  to: "2027-01-04",
  week: [[], [{ start: 540, end: 600 }], [], [], [], [], []],
});
const schedule = graphs.schedule({
  nodes: [
    { id: "cut", duration: 20 },
    { id: "pack", duration: 40 },
  ],
  edges: [{ from: "cut", to: "pack" }],
});
assert.assertEquals(
  schedule.find((node) => node.id === "pack")?.finish,
  available.minutes,
);
