// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// A worker must persist its acknowledgement before taking another job.
/* oxlint-disable no-await-in-loop */

/** Persistable payload with a stable idempotency key. */
export type Job<T> = { readonly id: string; readonly data: T };
/** Load pending work and atomically replace it with each serialized snapshot. */
export type QueueStore<T> = {
  readonly load: () => Promise<readonly Job<T>[]>;
  readonly save: (pending: readonly Job<T>[]) => Promise<void>;
};
/** Bound pending jobs and concurrent executions for one queue owner. */
export type QueueOptions<T> = {
  readonly store: QueueStore<T>;
  readonly limit: number;
  readonly concurrency: number;
  readonly execute: (job: Job<T>, signal: AbortSignal) => Promise<void>;
};
// One owner per store. Pending jobs include in-flight work until acknowledged.
// An interruption may replay a job, so executors use id as an idempotency key.
/** Run or resume pending jobs. Failed acknowledgements can replay completed work. */
export const workQueue = <T>(
  options: QueueOptions<T>,
): {
  run: (additions: readonly Job<T>[], signal: AbortSignal) => Promise<void>;
  resume: (signal: AbortSignal) => Promise<void>;
} => {
  const { store, limit, concurrency } = options;
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    !Number.isInteger(concurrency) ||
    concurrency < 1 ||
    concurrency > 64
  )
    throw new RangeError("Invalid queue limits");
  let active = false;
  const run = async (additions: readonly Job<T>[], signal: AbortSignal) => {
    if (active) throw new Error("Queue busy");
    active = true;
    try {
      signal.throwIfAborted();
      const saved = await store.load();
      if (saved.length + additions.length > limit)
        throw new RangeError("Queue full");
      const jobs = [...saved, ...additions];
      const pending = new Map(jobs.map((item) => [item.id, item]));
      if (pending.size !== jobs.length) throw new Error("Duplicate job");
      await store.save(jobs);
      const iterator = jobs.values();
      const stop = new AbortController();
      const combined = AbortSignal.any([signal, stop.signal]);
      let checkpoint = Promise.resolve();
      const worker = async () => {
        try {
          for (const job of iterator) {
            combined.throwIfAborted();
            await options.execute(job, combined);
            checkpoint = checkpoint.then(async () => {
              pending.delete(job.id);
              await store.save([...pending.values()]);
            });
            await checkpoint;
          }
        } catch (error) {
          stop.abort(error);
          throw error;
        }
      };
      await Promise.allSettled(
        Array.from({ length: Math.min(concurrency, jobs.length) }, worker),
      );
      combined.throwIfAborted();
    } finally {
      active = false;
    }
  };
  return { run, resume: (signal: AbortSignal) => run([], signal) };
};
