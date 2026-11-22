// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as flight from "./flight.ts";
import * as references from "./reference-table.ts";

const ID = "AAAAAAAAAAAAAAAAAAAAAA";
const OTHER = "BBBBBBBBBBBBBBBBBBBBBB";

const registered = (id: string) => {
  const fn = () => "saved";

  return Object.defineProperties(fn, {
    $$typeof: { value: flight.SERVER_REFERENCE_TAG },
    $$id: { value: id },
  });
};

const tableWith = (loads: string[]) =>
  references.createReferenceTable([
    [
      ID,
      {
        exportName: "save",
        load: () => {
          loads.push(ID);

          return Promise.resolve({
            save: registered(ID),
            secret: () => "other export",
          });
        },
      },
    ],
  ]);

nodeTest.describe("createReferenceTable", () => {
  nodeTest.it("is frozen and has no prototype", () => {
    const table = tableWith([]);

    assert.assert(Object.isFrozen(table));
    assert.assertEquals(Object.getPrototypeOf(table), null);
  });

  nodeTest.it("refuses malformed and repeated ids", () => {
    const entry = { exportName: "a", load: () => Promise.resolve({}) };

    assert.assertThrows(
      () => references.createReferenceTable([["short", entry]]),
      TypeError,
    );
    assert.assertThrows(
      () =>
        references.createReferenceTable([
          [ID, entry],
          [ID, entry],
        ]),
      TypeError,
      "twice",
    );
  });
});

nodeTest.describe("lookups", () => {
  const table = tableWith([]);
  const manifest = references.createServerManifest(table);

  for (const [label, key] of [
    ["an unknown id", OTHER],
    ["an id with #", `${ID}#secret`],
    ["an id with #*", `${ID}#*`],
    ["an id with an empty name", `${ID}#`],
    ["the empty id", ""],
    ["__proto__", "__proto__"],
    ["constructor", "constructor"],
    ["toString", "toString"],
    ["hasOwnProperty", "hasOwnProperty"],
  ] as const) {
    nodeTest.it(`finds nothing for ${label}`, () => {
      assert.assertEquals(references.lookupReference(table, key), null);
      assert.assertThrows(
        () => Reflect.get(manifest, key),
        Error,
        "no server reference",
      );
    });
  }

  nodeTest.it("answers a known id with its manifest entry", () => {
    assert.assertEquals(Reflect.get(manifest, ID), {
      id: ID,
      chunks: [],
      name: "save",
      async: true,
    });
  });
});

nodeTest.describe("createServerRequire", () => {
  nodeTest.it("throws for an unknown id without importing anything", () => {
    const loads: string[] = [];
    const require = references.createServerRequire(tableWith(loads));

    for (const id of [OTHER, `${ID}#secret`, "", "__proto__", 7]) {
      assert.assertThrows(() => require(id), Error, "unknown server reference");
    }

    assert.assertEquals(loads, []);
  });

  nodeTest.it("answers one memoized module with only the export", async () => {
    const loads: string[] = [];
    const require = references.createServerRequire(tableWith(loads));
    const first = require(ID);

    assert.assertStrictEquals(require(ID), first);

    const module = await first;

    assert.assertEquals(Object.keys(module), ["save"]);
    assert.assertEquals(Object.getPrototypeOf(module), null);
    assert.assertFalse("secret" in module);
    assert.assertEquals(loads, [ID]);
  });

  nodeTest.it("refuses an export registered under another id", async () => {
    const table = references.createReferenceTable([
      [
        ID,
        {
          exportName: "save",
          load: () => Promise.resolve({ save: registered(OTHER) }),
        },
      ],
    ]);

    await assert.assertRejects(
      () => references.createServerRequire(table)(ID),
      TypeError,
      "not registered under that id",
    );
  });

  nodeTest.it("refuses an export that is not a function", async () => {
    const table = references.createReferenceTable([
      [
        ID,
        { exportName: "save", load: () => Promise.resolve({ save: "text" }) },
      ],
    ]);

    await assert.assertRejects(
      () => references.createServerRequire(table)(ID),
      TypeError,
      "not a function",
    );
  });
});
