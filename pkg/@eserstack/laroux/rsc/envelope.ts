// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The action response envelope (doc-3 section 4.2), the brands that tell an
 * expected action error and a control signal from anything else, and their
 * wire forms. `/actions` and `/rsc/server` create the errors and signals;
 * dispatch only reads the brands, so a second copy of either module still
 * agrees with it.
 *
 * @module
 */

/** The brand an expected action error carries (ActionError in /actions). */
export const ACTION_ERROR: unique symbol = Symbol.for("laroux.action.error");

/** The brand a control signal carries (redirect, notFound and others). */
export const CONTROL_SIGNAL: unique symbol = Symbol.for("laroux.control");

/** The wire form of an action error. */
export type SerializedActionError = {
  readonly code: string;
  readonly message: string;
  readonly data?: unknown;
  /** Set for unexpected errors: it names the server log line. */
  readonly digest?: string;
};

/** An error app code meant the caller to see. */
export type ExpectedActionError = Error & {
  readonly [ACTION_ERROR]: true;
  readonly code: string;
  readonly data?: unknown;
  /** The HTTP status of the JSON endpoint; 400 by default. */
  readonly status?: number;
};

/** Tells an expected action error from anything else. */
export const isExpectedActionError = (
  error: unknown,
): error is ExpectedActionError =>
  error instanceof Error &&
  Object.hasOwn(error, ACTION_ERROR) &&
  typeof (error as { code?: unknown }).code === "string";

/** What a control signal asks for. */
export type ControlSignal =
  | {
      readonly kind: "redirect";
      readonly location: string;
      readonly status: 303 | 307 | 308;
    }
  | { readonly kind: "not-found" | "forbidden" | "unauthorized" };

/** The error a control signal is thrown as. */
export type ControlSignalError = Error & {
  readonly [CONTROL_SIGNAL]: ControlSignal;
};

/** Creates the error that carries a control signal. */
export const createControlSignal = (
  signal: ControlSignal,
): ControlSignalError => {
  const error = new Error(`laroux control signal: ${signal.kind}`);

  Object.defineProperty(error, CONTROL_SIGNAL, {
    value: Object.freeze({ ...signal }),
    enumerable: false,
  });

  return error as ControlSignalError;
};

/** The control signal an error carries, or null. */
export const controlSignalOf = (error: unknown): ControlSignal | null => {
  if (!(error instanceof Error) || !Object.hasOwn(error, CONTROL_SIGNAL)) {
    return null;
  }

  return (error as ControlSignalError)[CONTROL_SIGNAL];
};

const SIGNAL_CODES = {
  "not-found": "NOT_FOUND",
  forbidden: "FORBIDDEN",
  unauthorized: "UNAUTHORIZED",
} as const;

/**
 * The wire form of an error a handler threw: an expected action error keeps
 * its code, message and data; a notFound, forbidden or unauthorized signal
 * becomes its code; anything else becomes INTERNAL_SERVER_ERROR with the
 * digest and no detail.
 */
export const serializeActionError = (
  error: unknown,
  digest: string,
): SerializedActionError => {
  if (isExpectedActionError(error)) {
    return error.data === undefined
      ? { code: error.code, message: error.message }
      : { code: error.code, message: error.message, data: error.data };
  }

  const signal = controlSignalOf(error);

  if (signal !== null && signal.kind !== "redirect") {
    const code = SIGNAL_CODES[signal.kind];

    return { code, message: code };
  }

  return {
    code: "INTERNAL_SERVER_ERROR",
    message: "the action failed; the server log names the digest",
    digest,
  };
};

/** Tags and paths an action invalidated. */
export type Invalidation = {
  readonly tags: readonly string[];
  readonly paths: readonly string[];
};

/** The version 1 envelope, carried inside the Flight body. */
export type ActionEnvelope<T = unknown, Tree = unknown> =
  | {
      readonly v: 1;
      readonly ok: true;
      readonly data: T;
      readonly tree?: Tree;
      readonly redirect?: string;
      readonly invalidate?: Invalidation;
    }
  | {
      readonly v: 1;
      readonly ok: false;
      readonly error: SerializedActionError;
      readonly tree?: Tree;
      readonly redirect?: string;
      readonly invalidate?: Invalidation;
    };

/** What `x-laroux-action` says about a response. */
export type ActionOutcome = "ok" | "error" | "redirect" | "raw";

export type EnvelopeParts<T, Tree> = {
  readonly result:
    | { readonly ok: true; readonly data: T }
    | { readonly ok: false; readonly error: SerializedActionError };
  readonly tree?: Tree | undefined;
  readonly redirect?: string | undefined;
  readonly invalidate?: Invalidation | undefined;
};

/** Builds an envelope, leaving out the fields that are not set. */
export const createEnvelope = <T, Tree>(
  parts: EnvelopeParts<T, Tree>,
): ActionEnvelope<T, Tree> => {
  const extra = {
    ...(parts.tree === undefined ? {} : { tree: parts.tree }),
    ...(parts.redirect === undefined ? {} : { redirect: parts.redirect }),
    ...(parts.invalidate === undefined ||
    (parts.invalidate.tags.length === 0 && parts.invalidate.paths.length === 0)
      ? {}
      : { invalidate: parts.invalidate }),
  };

  return parts.result.ok
    ? { v: 1, ok: true, data: parts.result.data, ...extra }
    : { v: 1, ok: false, error: parts.result.error, ...extra };
};
