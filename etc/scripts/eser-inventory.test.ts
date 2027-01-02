// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as migration from "./eser-inventory.ts";
import * as crossRuntime from "../../pkg/@eserstack/standards/cross-runtime/mod.ts";

nodeTest.test("every source export and bin maps to a real file", async () => {
  const {
    workspace: entries,
    imports,
    commands,
    assets,
  } = await migration.inventory();
  assert.assertEquals(
    Object.keys(imports).length,
    entries.reduce(
      (n, e) => n + Object.keys(e.manifest.exports ?? {}).length,
      0,
    ),
  );
  await Promise.all(
    Object.values({ ...imports, ...commands }).map(async ({ source }) => {
      assert.assert(
        await crossRuntime.runtime.fs.exists(
          crossRuntime.runtime.path.join(migration.packages, source),
        ),
        source,
      );
    }),
  );
  assert.assertEquals(
    imports["@eserstack/fp/pipe"]?.destination,
    "eser/core/fp/pipe",
  );
  assert.assertEquals(
    imports["@eserstack/test-kit/assert"]?.destination,
    "eser/core/test-kit/assert",
  );
  assert.assertEquals(
    imports["@eserstack/posts/domain"]?.destination,
    "eser/posts/business",
  );
  assert.assertEquals(
    imports["@eserstack/primitives/calendar"]?.destination,
    "eser/core/calendar",
  );
  assert.assertEquals(
    imports["@eserstack/primitives/resilience"]?.destination,
    "eser/core/resilience",
  );
  assert.assertEquals(
    imports["@eserstack/formats/json"]?.destination,
    "eser/formats/json",
  );
  assert.assertEquals(commands["eser-posts"]?.destination, "eser posts");
  assert.assertEquals(assets["@eserstack/ajan-wasm"], [
    "ajan-wasm/eser-ajan.wasm",
  ]);
});
