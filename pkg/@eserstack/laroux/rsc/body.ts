// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Request bodies (doc-3 sections 7.9 and 19): the cap is known before any
 * read, the body is counted as it streams into `Request.formData()` or
 * `text()`, and parts and files are counted after the parse. There is no
 * custom multipart parser, on Node or on workerd.
 *
 * @module
 */

import * as errors from "./errors.ts";

/** The decoder limits the runtime reads, in bytes and counts. */
export type BodyLimits = {
  readonly body: number;
  readonly parts: number;
  readonly fields: number;
  readonly files: number;
  readonly fileSize: number;
  readonly bodyReadMs: number;
  /** decodeReply's arraySizeLimit; 1e6 is React's default (L-S2). */
  readonly replyArraySize: number;
};

/** The defaults of the `limits` config block. */
export const DEFAULT_LIMITS: BodyLimits = Object.freeze({
  body: 1024 * 1024,
  parts: 256,
  fields: 512,
  files: 8,
  fileSize: 1024 * 1024,
  bodyReadMs: 10_000,
  replyArraySize: 1_000_000,
});

const tooLarge = (message: string): errors.RejectError =>
  new errors.RejectError(413, message);

type CountedStream = {
  readonly stream: ReadableStream<Uint8Array>;
  /** Clears the deadline and releases the source; safe to call twice. */
  dispose(): Promise<void>;
};

const countedStream = (
  request: Request,
  limits: Pick<BodyLimits, "body" | "bodyReadMs">,
): CountedStream | null => {
  const length = request.headers.get("content-length");

  if (length !== null && Number(length) > limits.body) {
    throw tooLarge(`the body is over ${limits.body} bytes`);
  }

  if (request.body === null) {
    return null;
  }

  const reader = request.body.getReader();
  let seen = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let failure: errors.RejectError | null = null;

  const clear = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      timer = setTimeout(() => {
        timer = null;
        failure = new errors.RejectError(
          408,
          `the body did not arrive within ${limits.bodyReadMs} ms`,
        );
        controller.error(failure);
        reader.cancel(failure).catch(() => {});
      }, limits.bodyReadMs);
    },
    async pull(controller) {
      let chunk: ReadableStreamReadResult<Uint8Array>;

      try {
        chunk = await reader.read();
      } catch (error) {
        clear();
        controller.error(failure ?? error);

        return;
      }

      if (chunk.done) {
        clear();
        controller.close();

        return;
      }

      seen += chunk.value.byteLength;

      if (seen > limits.body) {
        clear();
        failure = tooLarge(`the body is over ${limits.body} bytes`);
        await reader.cancel(failure).catch(() => {});
        controller.error(failure);

        return;
      }

      controller.enqueue(chunk.value);
    },
    async cancel(reason) {
      clear();
      await reader.cancel(reason);
    },
  });

  return {
    stream,
    dispose: async () => {
      clear();
      await reader.cancel().catch(() => {});
    },
  };
};

/**
 * The body as a stream that errors once it passes the cap or the read
 * deadline. A Content-Length over the cap is refused before any read. The
 * deadline timer runs until the stream ends, errors or is cancelled.
 */
export const countedBody = (
  request: Request,
  limits: Pick<BodyLimits, "body" | "bodyReadMs">,
): ReadableStream<Uint8Array> | null =>
  countedStream(request, limits)?.stream ?? null;

const rejectionOf = (error: unknown): errors.RejectError | null => {
  if (error instanceof errors.RejectError) {
    return error;
  }

  const cause: unknown = error instanceof Error ? error.cause : undefined;

  return cause instanceof errors.RejectError ? cause : null;
};

/** Counts the entries of a parsed form against the limits. */
export const checkForm = (
  form: FormData,
  limits: Pick<BodyLimits, "parts" | "fields" | "files" | "fileSize">,
): void => {
  let parts = 0;
  let fields = 0;
  let files = 0;

  for (const [, value] of form) {
    parts++;

    if (typeof value === "string") {
      fields++;
    } else {
      files++;

      if (value.size > limits.fileSize) {
        throw tooLarge(`a file is over ${limits.fileSize} bytes`);
      }
    }
  }

  if (parts > limits.parts) {
    throw tooLarge(`${parts} parts are over the limit of ${limits.parts}`);
  }

  if (fields > limits.fields) {
    throw tooLarge(`${fields} fields are over the limit of ${limits.fields}`);
  }

  if (files > limits.files) {
    throw tooLarge(`${files} files are over the limit of ${limits.files}`);
  }
};

const isMultipart = (request: Request): boolean =>
  (request.headers.get("content-type") ?? "")
    .toLowerCase()
    .startsWith("multipart/form-data");

/**
 * Reads a body under the limits: FormData for multipart, text otherwise.
 * Throws a RejectError: 413 over a limit, 408 past the read deadline, 400
 * for a malformed body.
 */
export const readBody = async (
  request: Request,
  limits: BodyLimits,
): Promise<string | FormData> => {
  const counting = countedStream(request, limits);

  if (counting === null) {
    return isMultipart(request) ? new FormData() : "";
  }

  const counted = new Request(request.url, {
    method: "POST",
    headers: { "content-type": request.headers.get("content-type") ?? "" },
    body: counting.stream,
    duplex: "half",
  } as RequestInit);

  try {
    if (!isMultipart(request)) {
      return await counted.text();
    }

    const form = await counted.formData();

    checkForm(form, limits);

    return form;
  } catch (error) {
    const rejection = rejectionOf(error);

    if (rejection !== null) {
      throw rejection;
    }

    throw new errors.RejectError(400, "the body is malformed");
  } finally {
    // An early answer leaves the rest unread; release the source.
    await counting.dispose();
  }
};
