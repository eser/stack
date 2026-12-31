// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as results from "@eserstack/primitives/results";
import * as module from "./module.ts";

for (const argv of [
  ["dev", "oops"],
  ["build", "oops"],
  ["serve", "oops"],
  ["init", "folder", "oops"],
]) {
  nodeTest.test(
    `laroux-server rejects extra arguments to ${argv[0]}`,
    async () => {
      const app = module.moduleDef.toCommand("laroux", "1.0.0");
      const result = await app.parse(argv);
      assert.assert(results.isFail(result));
      assert.assertEquals(result.error.exitCode, 2);
      assert.assertStringIncludes(
        result.error.message ?? "",
        "unexpected argument",
      );
    },
  );
}
