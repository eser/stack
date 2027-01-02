// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as graphs from "./graphs.ts";
import * as calendar from "./calendar.ts";
nodeTest.test("working minutes union overlapping exclusions", () => {
  const input = {
    from: "2027-01-04",
    to: "2027-01-05",
    week: [
      [],
      [
        { start: 540, end: 720 },
        { start: 780, end: 1020 },
      ],
      [{ start: 540, end: 600 }],
      [],
      [],
      [],
      [],
    ],
    exclusions: {
      "2027-01-04": [
        { start: 540, end: 600 },
        { start: 580, end: 620 },
      ],
    },
  };
  assert.assertEquals(calendar.workingTime(input), { days: 2, minutes: 400 });
  assert.assertThrows(() =>
    calendar.workingTime({ ...input, to: "2027-02-29" }),
  );
});
nodeTest.test("schedule follows edge weights and serializes resources", () => {
  const nodes = [
    { id: "a", duration: 5, resource: "x" },
    { id: "b", duration: 2, resource: "x" },
    { id: "c", duration: 1 },
  ];
  for (const kind of ["FS", "SS", "FF", "SF"] as const) {
    const rows = graphs.schedule({
      nodes,
      edges: [{ from: "a", to: "c", kind, lag: 1 }],
    });
    assert.assertEquals(rows[2]?.start, { FS: 6, SS: 1, FF: 5, SF: 0 }[kind]);
    assert.assertEquals(rows[1]?.leveledStart, 5);
  }
  assert.assertThrows(() =>
    graphs.schedule({ nodes, edges: [{ from: "a", to: "a" }] }),
  );
});
