// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Validate the original JSON text before parsing can discard duplicate keys. */
export interface JSONInput {
  readonly text: string;
  readonly maxBytes?: number;
  readonly maxDepth?: number;
  readonly canonical?: boolean;
}
/** Validate original text synchronously and return a diagnostic on rejection. */
export type JSONAdapter = (input: JSONInput) => { readonly error?: string };
/** Validation failure reported by the selected adapter. */
export class JSONValidationError extends Error {
  override name = "JSONValidationError";
}

/** Validate original text before parsing. Check cancellation before the synchronous call. */
export const validateJSON = (
  input: JSONInput,
  adapter: JSONAdapter,
  signal?: AbortSignal,
): void => {
  signal?.throwIfAborted();
  const answer = adapter(input);
  if (answer.error !== undefined) throw new JSONValidationError(answer.error);
};
