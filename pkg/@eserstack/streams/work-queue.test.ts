// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as queue from "./work-queue.ts";
nodeTest.test(
  "checkpoints acknowledge only completed jobs and expose persistence failures",
  async () => {
    let pending: readonly queue.Job<number>[] = [];
    let fail = true;
    const signal = new AbortController().signal;
    const q = queue.workQueue<number>({
      limit: 2,
      concurrency: 1,
      store: {
        load: () => Promise.resolve(pending),
        save: (jobs) => {
          if (fail && jobs.length === 1)
            return Promise.reject(new Error("write"));
          pending = jobs;
          return Promise.resolve();
        },
      },
      execute: () => Promise.resolve(),
    });
    await assert.assertRejects(() =>
      q.run(
        [
          { id: "a", data: 1 },
          { id: "b", data: 2 },
        ],
        signal,
      ),
    );
    assert.assertEquals(pending.length, 2);
    fail = false;
    await q.resume(signal);
    assert.assertEquals(pending.length, 0);
    await assert.assertRejects(() => q.resume(AbortSignal.abort()));
  },
);

nodeTest.test(
  "two workers share a checkpoint writer without concurrent saves",
  async () => {
    let writing = false;
    let running = 0;
    let peak = 0;
    const sizes: number[] = [];
    const q = queue.workQueue<number>({
      limit: 4,
      concurrency: 2,
      store: {
        load: () => Promise.resolve([]),
        save: async (jobs) => {
          assert.assertEquals(writing, false);
          writing = true;
          await Promise.resolve();
          sizes.push(jobs.length);
          writing = false;
        },
      },
      execute: async () => {
        running++;
        peak = Math.max(peak, running);
        await Promise.resolve();
        running--;
      },
    });
    await q.run(
      [1, 2, 3, 4].map((data) => ({ id: String(data), data })),
      new AbortController().signal,
    );
    assert.assertEquals(peak, 2);
    assert.assertEquals(sizes, [4, 3, 2, 1, 0]);
  },
);
