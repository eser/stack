// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import * as crypto from "node:crypto";
import * as assets from "./assets.ts";

nodeTest.test(
  "native cache binds the version, signature, target and bytes before use",
  async (t) => {
    const cache = fs.mkdtempSync(path.join(os.tmpdir(), "eser-assets-"));
    t.after(() => fs.rmSync(cache, { recursive: true, force: true }));
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
    const key = publicKey.export({ type: "spki", format: "pem" }).toString();
    const version = "1.2.3";
    const bytes = Buffer.from("sample");
    const target = "linux-arm64";
    const asset = {
      component: "eser",
      target,
      name: "eser-v1.2.3-linux-arm64-eser",
      size: bytes.length,
      sha256: crypto.hash("sha256", bytes),
    };
    const payload = JSON.stringify({ version, assets: [asset] });
    const signed = {
      payload,
      signature: crypto
        .sign(null, Buffer.from(payload), privateKey)
        .toString("base64"),
    };
    assert.assertThrows(() =>
      assets.verify({ ...signed, payload: payload + " " }, key, version),
    );
    assert.assertThrows(() => assets.verify(signed, key, "1.2.4"));
    const manifest = assets.verify(signed, key, version);
    const opts = { cache, target, download: () => Promise.resolve(bytes) };
    await assert.assertRejects(() => assets.acquire(manifest, "ajan", opts));
    await assert.assertRejects(() =>
      assets.acquire(manifest, "eser", { ...opts, offline: true }),
    );
    await assert.assertRejects(() =>
      assets.acquire(manifest, "eser", {
        ...opts,
        download: () => Promise.resolve(Buffer.from("broken")),
      }),
    );
    await assert.assertRejects(() =>
      assets.acquire(manifest, "eser", {
        ...opts,
        download: () => Promise.reject(new Error("interrupted")),
      }),
    );
    assert.assertEquals(fs.readdirSync(cache), []);
    const [a, b] = await Promise.all([
      assets.acquire(manifest, "eser", opts),
      assets.acquire(manifest, "eser", opts),
    ]);
    assert.assertEquals(a, b);
    assert.assertEquals(
      await assets.acquire(manifest, "eser", { ...opts, offline: true }),
      a,
    );
    fs.writeFileSync(a, "broken");
    assert.assertThrows(() => assets.cached(manifest, "eser", opts));
  },
);
