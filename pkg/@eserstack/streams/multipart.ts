// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Each worker owns one part at a time and repairs follow completion.
/* oxlint-disable no-await-in-loop */

/** One-based part number and half-open byte range. */
export type Part = {
  readonly number: number;
  readonly start: number;
  readonly end: number;
};
/** Destination acknowledgement scoped to one source version. */
export type Receipt = { readonly number: number; readonly tag: string };
/** Split positive byte sizes into at most 10000 ordered ranges. */
export const planParts = (size: number, partSize: number): readonly Part[] => {
  if (
    !Number.isSafeInteger(size) ||
    size < 1 ||
    !Number.isSafeInteger(partSize) ||
    partSize < 1 ||
    Math.ceil(size / partSize) > 10000
  )
    throw new RangeError("Invalid multipart bounds");
  return Array.from({ length: Math.ceil(size / partSize) }, (_, i) => ({
    number: i + 1,
    start: i * partSize,
    end: Math.min(size, (i + 1) * partSize),
  }));
};
/** Caller-owned storage, signing, cancellation, retry and progress hooks. */
export type Transfer = {
  readonly size: number;
  readonly partSize: number;
  readonly concurrency?: number;
  readonly signal: AbortSignal;
  readonly held: (signal: AbortSignal) => Promise<readonly Receipt[]>;
  readonly read: (range: Part, signal: AbortSignal) => Promise<Uint8Array>;
  readonly sign: (part: Part, signal: AbortSignal) => Promise<string>;
  readonly put: (
    url: string,
    data: Uint8Array,
    signal: AbortSignal,
  ) => Promise<string>;
  readonly retry: (
    error: unknown,
    attempt: number,
    signal: AbortSignal,
  ) => Promise<boolean>;
  readonly checkpoint?: (receipt: Receipt) => Promise<void>;
  readonly progress?: (bytes: number) => void;
  readonly complete: (
    parts: readonly Receipt[],
    signal: AbortSignal,
  ) => Promise<"done" | "incomplete">;
};
const send = async (
  t: Transfer,
  p: Part,
  signal: AbortSignal,
): Promise<Receipt> => {
  signal.throwIfAborted();
  const data = await t.read(p, signal);
  if (data.byteLength !== p.end - p.start)
    throw new RangeError("Unexpected part length");
  for (let attempt = 1; ; attempt++) {
    signal.throwIfAborted();
    try {
      const url = await t.sign(p, signal);
      signal.throwIfAborted();
      const tag = await t.put(url, data, signal);
      if (tag.length === 0) throw new Error("Missing part receipt");
      return { number: p.number, tag };
    } catch (error) {
      signal.throwIfAborted();
      if (attempt >= 5 || !(await t.retry(error, attempt, signal))) throw error;
    }
  }
};
// Held receipts belong to this immutable source version. A retry always obtains a new URL.
/** Skip acknowledged parts and sign each attempt afresh. Allow two incomplete-upload repairs. */
export const resumeUpload = async (t: Transfer): Promise<void> => {
  const plan = planParts(t.size, t.partSize);
  const limit = t.concurrency ?? 2;
  if (!Number.isInteger(limit) || limit < 1 || limit > 32)
    throw new RangeError("Invalid transfer concurrency");
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, t.signal]);
  for (let round = 0; round < 3; round++) {
    signal.throwIfAborted();
    const receipts = new Map<number, Receipt>();
    let bytes = 0;
    for (const receipt of await t.held(signal)) {
      const p = plan[receipt.number - 1];
      if (
        p === undefined ||
        p.number !== receipt.number ||
        receipts.has(p.number) ||
        receipt.tag.length === 0
      )
        throw new RangeError("Invalid checkpoint");
      receipts.set(p.number, receipt);
      bytes += p.end - p.start;
    }
    t.progress?.(bytes);
    const missing = plan.filter((p) => !receipts.has(p.number)).values();
    const worker = async () => {
      try {
        for (const part of missing) {
          const receipt = await send(t, part, signal);
          signal.throwIfAborted();
          await t.checkpoint?.(receipt);
          receipts.set(part.number, receipt);
          bytes += part.end - part.start;
          t.progress?.(bytes);
        }
      } catch (error) {
        controller.abort(error);
        throw error;
      }
    };
    const results = await Promise.allSettled(
      Array.from({ length: limit }, worker),
    );
    const failed = results.find((r) => r.status === "rejected");
    if (failed !== undefined) throw failed.reason;
    signal.throwIfAborted();
    if (
      (await t.complete(
        Array.from(receipts.values()).sort((a, b) => a.number - b.number),
        signal,
      )) === "done"
    )
      return;
  }
  throw new Error("Upload remains incomplete after repair");
};
