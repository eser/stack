// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Retry indices start at one. Omit retries or pass zero for unlimited retries. */
export interface RetryInput {
  readonly index: number;
  readonly initialMs: number;
  readonly capMs: number;
  readonly retries?: number;
}
/** Synchronous delay calculator returning milliseconds, null on exhaustion or an error. */
export type RetryAdapter = (input: RetryInput) => {
  readonly value: number | null;
  readonly error?: string;
};
/** Reports invalid retry inputs returned by an adapter. */
export class RetryError extends Error {
  override name = "RetryError";
}

/** Return the delay in milliseconds, or null when the retry budget is exhausted. */
export const retryDelay = (
  input: RetryInput,
  adapter: RetryAdapter,
  signal?: AbortSignal,
): number | null => {
  signal?.throwIfAborted();
  const answer = adapter(input);
  if (answer.error !== undefined) throw new RetryError(answer.error);
  return answer.value;
};
