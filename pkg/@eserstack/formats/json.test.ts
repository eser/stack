// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as json from "./json.ts";

nodeTest.test(
  "the JSON adapter receives the unchanged document and options",
  () => {
    const input = { text: '{"a":1,"a":2}', canonical: true };
    let seen = "";
    assert.assertThrows(
      () =>
        json.validateJSON(input, (req) => {
          seen = req.text;
          return { error: "duplicate" };
        }),
      json.JSONValidationError,
    );
    assert.assertEquals(seen, input.text);
  },
);
