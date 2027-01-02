// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as assert from "eser/core/test-kit/assert";
import * as streams from "eser/core/streams";
const signal = new AbortController().signal;
let pending: readonly streams.Job<number>[] = [];
const sent: number[] = [];
const queue = streams.workQueue<number>({
  limit: 2,
  concurrency: 1,
  store: {
    load: () => Promise.resolve(pending),
    save: (jobs) => {
      pending = jobs;
      return Promise.resolve();
    },
  },
  execute: async () => {
    await streams.multipart.resumeUpload({
      signal,
      size: 5,
      partSize: 3,
      held: () => Promise.resolve([{ number: 1, tag: "held" }]),
      read: (part) => {
        sent.push(part.start);
        return Promise.resolve(new Uint8Array(part.end - part.start));
      },
      sign: () => Promise.resolve("memory://part"),
      put: () => Promise.resolve("receipt"),
      retry: () => Promise.resolve(false),
      complete: () => Promise.resolve("done"),
    });
  },
});
await queue.run([{ id: "upload-1", data: 5 }], signal);
assert.assertEquals(sent, [3]);
assert.assertEquals(pending.length, 0);
