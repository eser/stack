// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as assert from "eser/core/test-kit/assert";
import * as functions from "eser/core/functions";
import * as primitives from "eser/core/primitives";
const result = await functions.run(async function* () {
  const user = yield* primitives.results.ok({ id: 1, name: "Ada" });
  return user.name;
});
assert.assertEquals(
  primitives.results.match(result, { ok: (name) => name, fail: () => "" }),
  "Ada",
);
