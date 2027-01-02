// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as uploads from "./multipart.ts";
nodeTest.test(
  "repair missing parts with new URLs and skip held data",
  async () => {
    let count = 0;
    let signs = 0;
    const seen: number[] = [];
    const transfer: uploads.Transfer = {
      signal: new AbortController().signal,
      size: 5,
      partSize: 3,
      held: () => Promise.resolve([{ number: 1, tag: "held" }]),
      read: (part) => {
        seen.push(part.start);
        return Promise.resolve(new Uint8Array(part.end - part.start));
      },
      sign: () => Promise.resolve(String(++signs)),
      put: (url) => {
        if (url === "1") return Promise.reject(new Error("expired"));
        return Promise.resolve(url);
      },
      retry: () => Promise.resolve(true),
      complete: (parts) => {
        assert.assertEquals(parts.length, 2);
        return Promise.resolve(++count === 1 ? "incomplete" : "done");
      },
    };
    await uploads.resumeUpload(transfer);
    assert.assertEquals(seen, [3, 3]);
    assert.assertEquals(signs, 3);
    await assert.assertRejects(() =>
      uploads.resumeUpload({
        ...transfer,
        read: () => Promise.resolve(new Uint8Array()),
      }),
    );
    await assert.assertRejects(() =>
      uploads.resumeUpload({ ...transfer, signal: AbortSignal.abort() }),
    );
    assert.assertThrows(() => uploads.planParts(10001, 1));
  },
);
