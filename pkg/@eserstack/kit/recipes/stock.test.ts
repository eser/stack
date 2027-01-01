// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as stock from "./stock.ts";
nodeTest.test(
  "stock list and dry run pass options once even on errors",
  async () => {
    const calls: unknown[] = [];
    const recipes = stock.createRecipes((name, options) => {
      calls.push([name, options]);
      return Promise.resolve(
        name === "kitListRecipes"
          ? { recipes: [] }
          : { error: "post-install failed" },
      );
    });
    await recipes.list({ tag: "go" });
    const options = {
      recipeName: "demo",
      dryRun: true,
      local: true,
      variables: { name: "Ada" },
    };
    await assert.assertRejects(
      () => recipes.apply(options),
      Error,
      "post-install failed",
    );
    assert.assertEquals(calls, [
      ["kitListRecipes", { tag: "go" }],
      ["kitApplyRecipe", options],
    ]);
  },
);
