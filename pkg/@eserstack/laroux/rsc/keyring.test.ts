// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as errors from "./errors.ts";
import * as keyring from "./keyring.ts";
import * as testHost from "./testdata/host.ts";

const K1 = testHost.testKey(1);
const K2 = testHost.testKey(2);

nodeTest.describe("parseKeys", () => {
  nodeTest.it("reads kids and keys in order", () => {
    const keys = keyring.parseKeys(`k1:${K1},k2:${K2}`);

    assert.assertEquals([...keys.keys()], ["k1", "k2"]);
    assert.assertEquals(keys.get("k1")?.length, 32);
  });

  for (const [label, text, message] of [
    ["a kid with a dot", `a.b:${K1}`, "entry 1"],
    ["a padded kid", ` k1 :${K1}`, "entry 1"],
    ["an empty kid", `:${K1}`, "entry 1"],
    ["a key without a kid", K1, "entry 1"],
    ["a kid of 33 characters", `${"k".repeat(33)}:${K1}`, "entry 1"],
    ["a kid named twice", `k1:${K1},k1:${K2}`, "twice"],
    ["a key that is not base64", "k1:not base64!", "not canonical base64"],
    ["a key of 16 bytes", `k1:${btoa("x".repeat(16))}`, "shorter than 32"],
    ["a non-canonical key", `k1:${K1.slice(0, -2)}B=`, "not canonical"],
  ] as const) {
    nodeTest.it(`refuses ${label}`, () => {
      assert.assertThrows(
        () => keyring.parseKeys(text),
        errors.KeyringError,
        message,
      );
    });
  }

  nodeTest.it("never names the key in an error", () => {
    const short = btoa("secret-material!");
    const error = assert.assertThrows(
      () => keyring.parseKeys(`k1:${short}`),
      errors.KeyringError,
    );

    assert.assertFalse(error.message.includes(short));
  });
});

nodeTest.describe("keyringFromEnv", () => {
  nodeTest.it("makes the first key active", () => {
    const ring = keyring.keyringFromEnv(
      { LAROUX_KEYS: `new:${K2},old:${K1}` },
      { mode: "production" },
    );

    assert.assertEquals(ring?.activeKid, "new");
    assert.assertEquals(ring?.kids, ["new", "old"]);
    assert.assert(ring?.has("old"));
  });

  nodeTest.it("reads LAROUX_SECRET as one key", () => {
    const ring = keyring.keyringFromEnv(
      { LAROUX_SECRET: K1 },
      { mode: "production" },
    );

    assert.assertEquals(ring?.kids, [keyring.SECRET_KID]);
  });

  nodeTest.it("returns null without keys", () => {
    assert.assertEquals(
      keyring.keyringFromEnv({}, { mode: "production" }),
      null,
    );
  });

  nodeTest.it("refuses the dropped variables and both variables", () => {
    for (const name of [
      "LAROUX_ACTIONS_SECRET",
      "LAROUX_ACTIONS_KEYS",
      "LAROUX_SECRET_PREVIOUS",
    ]) {
      assert.assertThrows(
        () => keyring.keyringFromEnv({ [name]: K1 }, { mode: "production" }),
        errors.KeyringError,
        name,
      );
    }

    assert.assertThrows(
      () =>
        keyring.keyringFromEnv(
          { LAROUX_KEYS: `k1:${K1}`, LAROUX_SECRET: K2 },
          { mode: "production" },
        ),
      errors.KeyringError,
      "not both",
    );
  });

  nodeTest.it("takes dev keys in development only", () => {
    const ring = keyring.keyringFromEnv(
      {},
      { mode: "development", devKeys: `dev:${K1}` },
    );

    assert.assertEquals(ring?.activeKid, "dev");
    assert.assertThrows(
      () =>
        keyring.keyringFromEnv(
          {},
          { mode: "production", devKeys: `dev:${K1}` },
        ),
      errors.KeyringError,
      "outside development",
    );
  });

  nodeTest.it("changes the fingerprint when a kid is added or retired", () => {
    const one = keyring.createKeyring(keyring.parseKeys(`k1:${K1}`));
    const two = keyring.createKeyring(keyring.parseKeys(`k1:${K1},k2:${K2}`));
    const reordered = keyring.createKeyring(
      keyring.parseKeys(`k2:${K2},k1:${K1}`),
    );

    assert.assertNotEquals(one.fingerprint, two.fingerprint);
    assert.assertEquals(two.fingerprint, reordered.fingerprint);
  });
});
