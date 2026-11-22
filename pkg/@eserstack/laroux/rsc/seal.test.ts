// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as base64url from "./base64url.ts";
import * as errors from "./errors.ts";
import * as keyring from "./keyring.ts";
import * as seal from "./seal.ts";
import * as testHost from "./testdata/host.ts";

const ringOf = (text: string): keyring.Keyring =>
  keyring.createKeyring(keyring.parseKeys(text));

const K1 = testHost.testKey(1);
const K2 = testHost.testKey(2);
const ring = ringOf(`k1:${K1}`);
const NOW = 1_800_000_000_000;
const ID = "AAAAAAAAAAAAAAAAAAAAAA";

const sealed = (exp = 0): Promise<string> =>
  seal.sealText(ring, '["a"]', { purpose: "bound", id: ID, exp });

const reasonOf = async (value: unknown, open = ring, now = NOW) => {
  const error = await assert.assertRejects(
    () => seal.unsealText(open, value, { purpose: "bound", id: ID, now }),
    errors.SealError,
  );

  return [error.status, error.reason];
};

nodeTest.describe("sealText and unsealText", () => {
  nodeTest.it("round-trips with the kid and expiry in the clear", async () => {
    const value = await sealed(NOW + 1000);
    const [kid, exp] = value.split(".");

    assert.assertEquals([kid, exp], ["k1", String(NOW + 1000)]);
    assert.assertEquals(
      await seal.unsealText(ring, value, {
        purpose: "bound",
        id: ID,
        now: NOW,
      }),
      '["a"]',
    );
  });

  nodeTest.it("keeps purposes apart", async () => {
    const value = await sealed();
    const error = await assert.assertRejects(
      () =>
        seal.unsealText(ring, value, { purpose: "flash", id: ID, now: NOW }),
      errors.SealError,
    );

    assert.assertEquals(error.reason, "tampered");
  });

  nodeTest.it("keeps ids apart", async () => {
    const value = await sealed();
    const error = await assert.assertRejects(
      () =>
        seal.unsealText(ring, value, {
          purpose: "bound",
          id: "BBBBBBBBBBBBBBBBBBBBBB",
          now: NOW,
        }),
      errors.SealError,
    );

    assert.assertEquals(error.status, 400);
  });

  nodeTest.it(
    "answers 400 for plaintext, bad formats and tampering",
    async () => {
      const value = await sealed();
      const [kid, exp, blob = ""] = value.split(".");
      const bytes = base64url.decodeBase64Url(blob) ?? new Uint8Array();

      bytes[bytes.length - 1] = (bytes.at(-1) ?? 0) ^ 1;

      assert.assertEquals(await reasonOf(["a"]), [400, "plaintext"]);
      assert.assertEquals(await reasonOf("a.b"), [400, "format"]);
      assert.assertEquals(await reasonOf(`${kid}.01.${blob}`), [400, "format"]);
      assert.assertEquals(await reasonOf(`${kid}.${exp}.${blob}=`), [
        400,
        "format",
      ]);
      assert.assertEquals(
        await reasonOf(`${kid}.${exp}.${base64url.encodeBase64Url(bytes)}`),
        [400, "tampered"],
      );
      // An edited expiry is a forgery, since it is in the additional data.
      assert.assertEquals(await reasonOf(`${kid}.5.${blob}`), [
        400,
        "tampered",
      ]);
    },
  );

  nodeTest.it(
    "answers 409 for an expired seal, checked after decryption",
    async () => {
      const value = await sealed(NOW - 1);

      assert.assertEquals(await reasonOf(value), [409, "expired"]);
    },
  );

  nodeTest.it(
    "opens a retired kid while it is listed, and 409 after",
    async () => {
      const value = await sealed();
      const rotated = ringOf(`k2:${K2},k1:${K1}`);
      const retired = ringOf(`k2:${K2}`);

      assert.assertEquals(
        await seal.unsealText(rotated, value, {
          purpose: "bound",
          id: ID,
          now: NOW,
        }),
        '["a"]',
      );
      assert.assertEquals(await reasonOf(value, retired), [409, "unknown-kid"]);
      assert.assertEquals(new errors.SealError("unknown-kid").headers, {
        "x-laroux-seal": "unknown-kid",
      });
    },
  );

  nodeTest.it(
    "refuses a seal made under another key with the same kid",
    async () => {
      const value = await sealed();

      assert.assertEquals(await reasonOf(value, ringOf(`k1:${K2}`)), [
        400,
        "tampered",
      ]);
    },
  );
});

nodeTest.describe("signBytes and verifyBytes", () => {
  const data = new TextEncoder().encode("island token");

  nodeTest.it("verifies its own MAC and refuses others", async () => {
    const signature = await seal.signBytes(ring, data, {
      purpose: "island-sign",
    });
    const [kid, mac = ""] = signature.split(".");
    const alphabet =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const last = alphabet.indexOf(mac.at(-1) ?? "A");
    // The same 32 bytes: the low bits of the last character are unused.
    const respelled = `${mac.slice(0, -1)}${alphabet[last ^ 1]}`;

    await seal.verifyBytes(ring, data, signature, { purpose: "island-sign" });

    const forgeries = [
      [
        `${kid}.${mac.slice(0, -2)}${mac.at(-2) === "A" ? "B" : "A"}${mac.at(-1)}`,
        "tampered",
      ],
      [`${kid}.${respelled}`, "format"],
      [`${kid}.${mac}`.replace(".", ""), "format"],
      [`k9.${mac}`, "unknown-kid"],
    ] as const;
    const reasons = await Promise.all(
      forgeries.map(async ([forged]) => {
        const error = await assert.assertRejects(
          () =>
            seal.verifyBytes(ring, data, forged, { purpose: "island-sign" }),
          errors.SealError,
        );

        return error.reason;
      }),
    );

    assert.assertEquals(
      reasons,
      forgeries.map(([, reason]) => reason),
    );

    await assert.assertRejects(
      () => seal.verifyBytes(ring, data, signature, { purpose: "island-seal" }),
      errors.SealError,
    );
  });
});

nodeTest.describe("sealExpiry", () => {
  nodeTest.it("gives cacheable output no expiry", () => {
    assert.assertEquals(seal.sealExpiry({ now: NOW, cacheable: true }), 0);
    assert.assertEquals(
      seal.sealExpiry({ now: NOW, cacheable: false }),
      NOW + seal.DEFAULT_SEAL_TTL_MS,
    );
    assert.assertEquals(
      seal.sealExpiry({ now: NOW, cacheable: false, ttlMs: 5 }),
      NOW + 5,
    );
  });
});

nodeTest.describe("base64url", () => {
  nodeTest.it("decodes the canonical spelling only", () => {
    const text = base64url.encodeBase64Url(new Uint8Array([255, 1]));

    assert.assertEquals(text, "_wE");
    assert.assertEquals(
      base64url.decodeBase64Url(text),
      new Uint8Array([255, 1]),
    );
    assert.assertEquals(base64url.decodeBase64Url("_wF"), null);
    assert.assertEquals(base64url.decodeBase64Url("_w=="), null);
    assert.assertEquals(base64url.decodeBase64Url("a"), null);
  });
});
