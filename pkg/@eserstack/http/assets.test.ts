// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as assets from "./assets.ts";
nodeTest.test(
  "static representations respect exclusions and validators",
  async () => {
    const req = (tag: string) =>
      new Request("https://example.test", {
        headers: { "Accept-Encoding": "gzip;q=0.5, br", "If-None-Match": tag },
      });
    const read = () => Promise.resolve(new Uint8Array([1, 2]));
    const first = await assets.assetResponse(req(""), {}, read);
    assert.assertEquals(first.headers.get("content-encoding"), "br");
    const cached = await assets.assetResponse(
      req(first.headers.get("etag") ?? ""),
      {},
      read,
    );
    assert.assertEquals(cached.status, 304);
    assert.assertEquals(assets.encodings("*;q=0"), []);
    assert.assertEquals(assets.encodings("gzip;q=0, *;q=1"), [
      "br",
      "identity",
    ]);
  },
);
