// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// A decision depends on the previous response and delay.
/* oxlint-disable no-await-in-loop */

/** Replayable request factory, bounded attempts, response classifier and clock hooks. */
export type ResponsePolicy = {
  readonly request: (attempt: number, signal: AbortSignal) => Promise<Response>;
  readonly classify: (
    status: number,
    prefix: Uint8Array,
  ) => "retry" | "return" | "default";
  readonly wait: (ms: number, signal: AbortSignal) => Promise<void>;
  readonly now: () => number;
  readonly maxDelayMs: number;
  readonly attempts: number;
  readonly signal: AbortSignal;
};
const inspect = async (response: Response) => {
  const reader = response.body?.getReader();
  if (reader === undefined) return new Uint8Array();
  try {
    const buffer = new Uint8Array(4096);
    let used = 0;
    while (used < buffer.length) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const prefix = chunk.value.subarray(0, buffer.length - used);
      buffer.set(prefix, used);
      used += prefix.length;
    }
    return buffer.subarray(0, used);
  } finally {
    reader.releaseLock();
  }
};
// Opt in only when the factory can safely replay the operation.
/** Inspect up to 4096 bytes before retrying. The caller owns the returned response body. */
export const requestWithPolicy = async (
  p: ResponsePolicy,
): Promise<Response> => {
  if (
    !Number.isSafeInteger(p.attempts) ||
    p.attempts < 1 ||
    p.attempts > 32 ||
    !Number.isSafeInteger(p.maxDelayMs) ||
    p.maxDelayMs < 0
  )
    throw new RangeError("Invalid retry bounds");
  for (let attempt = 1; ; attempt++) {
    p.signal.throwIfAborted();
    const response = await p.request(attempt, p.signal);
    if (attempt === p.attempts) return response;
    const preview = response.clone();
    let decision: ReturnType<ResponsePolicy["classify"]>;
    try {
      decision = p.classify(response.status, await inspect(preview));
    } catch (error) {
      void response.body?.cancel().catch(() => undefined);
      throw error;
    } finally {
      void preview.body?.cancel().catch(() => undefined);
    }
    if (
      decision === "return" ||
      (decision === "default" &&
        response.status !== 429 &&
        response.status < 500)
    )
      return response;
    await response.body?.cancel();
    const hint = response.headers.get("retry-after");
    const delay =
      hint === null
        ? Number.NaN
        : /^\d+$/.test(hint)
          ? Number(hint) * 1000
          : Date.parse(hint) - p.now();
    await p.wait(
      Math.min(
        p.maxDelayMs,
        Number.isNaN(delay) ? 1000 * 2 ** (attempt - 1) : Math.max(0, delay),
      ),
      p.signal,
    );
  }
};
