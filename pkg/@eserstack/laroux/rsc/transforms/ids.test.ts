// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as transforms from "./mod.ts";

const base = {
  kind: "action",
  salt: "app",
  path: "app/actions.ts",
  exportName: "save",
} as const;

nodeTest.describe("deriveId", () => {
  nodeTest.it(
    "gives 22 base64url characters, the same for the same input",
    async () => {
      const first = await transforms.deriveId(base);
      const second = await transforms.deriveId({ ...base });

      assert.assertMatch(first, /^[A-Za-z0-9_-]{22}$/);
      assert.assertEquals(first, second);
    },
  );

  nodeTest.it("changes with the kind, salt, path and export name", async () => {
    const id = await transforms.deriveId(base);
    const others = await Promise.all([
      transforms.deriveId({ ...base, kind: "island" }),
      transforms.deriveId({ ...base, salt: "other" }),
      transforms.deriveId({ ...base, path: "app/other.ts" }),
      transforms.deriveId({ ...base, exportName: "remove" }),
    ]);

    for (const other of others) {
      assert.assertNotEquals(other, id);
    }
  });

  nodeTest.it(
    "puts the flags in the first byte and keeps the hash",
    async () => {
      const plain = await transforms.deriveId(base);
      const parallel = await transforms.deriveId({
        ...base,
        flags: transforms.ActionFlags.parallel | transforms.ActionFlags.state,
      });

      assert.assertEquals(transforms.readIdFlags(plain), 0);
      assert.assertEquals(transforms.readIdFlags(parallel), 2 | 8);
      assert.assertNotEquals(parallel, plain);
      assert.assertEquals(parallel.slice(2), plain.slice(2));
    },
  );

  nodeTest.it("refuses flags outside a byte", async () => {
    await assert.assertRejects(
      () => transforms.deriveId({ ...base, flags: 256 }),
      RangeError,
    );
  });

  nodeTest.it("readIdFlags refuses what is not an id", () => {
    for (const value of [
      "",
      "#",
      "abc",
      `${"a".repeat(21)}#`,
      `${"a".repeat(23)}`,
    ]) {
      assert.assertEquals(transforms.readIdFlags(value), null);
    }
  });
});

nodeTest.describe("idPathOf", () => {
  nodeTest.it("is root-relative, whatever the checkout location", () => {
    assert.assertEquals(
      transforms.idPathOf("/a/app/routes/page.tsx", "/a/app"),
      "routes/page.tsx",
    );
    assert.assertEquals(
      transforms.idPathOf("/b/c/app/routes/page.tsx", "/b/c/app/"),
      "routes/page.tsx",
    );
    assert.assertEquals(
      transforms.idPathOf("C:\\app\\routes\\page.tsx", "C:\\app"),
      "routes/page.tsx",
    );
  });

  nodeTest.it(
    "names a package module by its package path, whatever the store layout",
    () => {
      const flat = transforms.idPathOf(
        "/app/node_modules/ui-kit/dist/button.js",
        "/app",
      );
      const pnpm = transforms.idPathOf(
        "/app/node_modules/.pnpm/ui-kit@1.2.0/node_modules/ui-kit/dist/button.js",
        "/app",
      );

      assert.assertEquals(flat, "ui-kit/dist/button.js");
      assert.assertEquals(pnpm, flat);
    },
  );

  nodeTest.it("refuses a file outside the root", () => {
    assert.assertThrows(
      () => transforms.idPathOf("/elsewhere/x.ts", "/app"),
      RangeError,
    );
  });
});

nodeTest.describe("resolveIdSalt", () => {
  nodeTest.it(
    "takes the config, then the env var, then the package name",
    () => {
      assert.assertEquals(
        transforms.resolveIdSalt({ config: "c", env: "e", packageName: "p" }),
        "c",
      );
      assert.assertEquals(
        transforms.resolveIdSalt({ config: null, env: "e", packageName: "p" }),
        "e",
      );
      assert.assertEquals(
        transforms.resolveIdSalt({ env: "", packageName: "p" }),
        "p",
      );
    },
  );
});

nodeTest.describe("aliasIdOf", () => {
  nodeTest.it("appends ~d", () => {
    assert.assertEquals(transforms.aliasIdOf("abc"), "abc~d");
  });
});
