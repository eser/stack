// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as graphs from "./graphs.ts";
nodeTest.test("baseline changes use stable ids", () => {
  const base = { id: "a", start: 0, finish: 2 };
  assert.assertEquals(
    graphs.variance(
      [base, { ...base, id: "b" }],
      [
        { ...base, finish: 5 },
        { ...base, id: "c" },
      ],
    ),
    {
      added: ["c"],
      removed: ["b"],
      shifted: [{ id: "a", startDelta: 0, finishDelta: 3 }],
    },
  );
});
