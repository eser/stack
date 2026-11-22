// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import { runtime } from "@eserstack/standards/cross-runtime";
import * as assert from "@eserstack/test-kit/assert";
import * as errors from "./errors.ts";
import * as keyring from "./keyring.ts";
import * as startup from "./startup.ts";
import * as testHost from "./testdata/host.ts";

const ring = keyring.createKeyring(
  keyring.parseKeys(`new:${testHost.testKey(2)},old:${testHost.testKey(1)}`),
);

nodeTest.describe("assertReactVersions", () => {
  nodeTest.it("accepts one version at or above the floor", () => {
    startup.assertReactVersions({
      react: "19.3.1",
      reactDom: "19.3.1",
      flight: "19.3.1",
    });
    startup.assertReactVersions(
      { react: "19.4.0", reactDom: "19.4.0", flight: "19.4.0" },
      "19.3.1",
    );
  });

  nodeTest.it("refuses mismatched versions", () => {
    assert.assertThrows(
      () =>
        startup.assertReactVersions({
          react: "19.3.1",
          reactDom: "19.3.2",
          flight: "19.3.1",
        }),
      errors.StartupError,
      "must be the same version",
    );
    assert.assertThrows(
      () =>
        startup.assertReactVersions({
          react: "19.3.1",
          reactDom: "19.3.1",
          flight: "19.3.0",
        }),
      errors.StartupError,
      "Flight runtime",
    );
  });

  nodeTest.it("refuses versions below the floor", () => {
    assert.assertThrows(
      () =>
        startup.assertReactVersions({
          react: "19.2.9",
          reactDom: "19.2.9",
          flight: "19.2.9",
        }),
      errors.StartupError,
      "below",
    );
    assert.assertFalse(startup.meetsFloor("19.3.1-canary-1", "19.3.1"));
    assert.assert(startup.meetsFloor("19.10.0", "19.3.1"));
    assert.assertFalse(startup.meetsFloor("next", "19.3.1"));
  });

  nodeTest.it("reads the vendored Flight runtime's version", async () => {
    const version = await startup.readFlightVersion(
      async (url) => await runtime.fs.readTextFile(url.pathname),
    );

    assert.assertMatch(version, /^\d+\.\d+\.\d+/);
  });
});

nodeTest.describe("assertKeyringReady", () => {
  nodeTest.it("refuses a build that needs keys when none are set", () => {
    assert.assertThrows(
      () =>
        startup.assertKeyringReady({
          keyring: null,
          required: true,
          buildKids: [],
        }),
      errors.StartupError,
      "LAROUX_KEYS",
    );
    startup.assertKeyringReady({
      keyring: null,
      required: false,
      buildKids: [],
    });
  });

  nodeTest.it("refuses a build kid the keyring lacks", () => {
    startup.assertKeyringReady({
      keyring: ring,
      required: true,
      buildKids: ["old", "new"],
    });

    const error = assert.assertThrows(
      () =>
        startup.assertKeyringReady({
          keyring: ring,
          required: true,
          buildKids: ["retired"],
        }),
      errors.StartupError,
    );

    assert.assertStringIncludes(error.message, "retired");
  });

  nodeTest.it("parses laroux-build-keys.json", () => {
    assert.assertEquals(startup.parseBuildKeys('{"kids":["a","b"]}'), [
      "a",
      "b",
    ]);
    assert.assertThrows(
      () => startup.parseBuildKeys('{"kids":["a.b"]}'),
      errors.StartupError,
    );
    assert.assertThrows(() => startup.parseBuildKeys("{"), errors.StartupError);
  });
});
