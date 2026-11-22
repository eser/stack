// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The typed client codes of the pre-dispatch statuses (doc-3 section 4.4).
 */
export const STATUS_CODES = {
  400: "BAD_REQUEST",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  408: "REQUEST_TIMEOUT",
  409: "ACTION_UNAVAILABLE",
  413: "CONTENT_TOO_LARGE",
  415: "UNSUPPORTED_MEDIA_TYPE",
  429: "TOO_MANY_REQUESTS",
} as const;

/** A status a request can get before its handler runs. */
export type RejectStatus = keyof typeof STATUS_CODES;

/** The client code of a pre-dispatch status. */
export type RejectCode = (typeof STATUS_CODES)[RejectStatus];

/**
 * A request rejected before its handler ran. The response carries the
 * status, the code as its text body and the extra headers, such as
 * `x-laroux-action-unknown` for an action of another build.
 */
export class RejectError extends Error {
  readonly status: RejectStatus;
  readonly code: RejectCode;
  readonly headers: Readonly<Record<string, string>>;

  constructor(
    status: RejectStatus,
    message: string,
    headers: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "RejectError";
    this.status = status;
    this.code = STATUS_CODES[status];
    this.headers = headers;
  }
}

/**
 * A process or isolate that must not serve: a missing keyring, a build kid
 * the keyring lacks, mismatched React versions or a doubled install. The
 * message names what to fix and never holds a key.
 */
export class StartupError extends Error {
  constructor(message: string) {
    super(`laroux: ${message}`);
    this.name = "StartupError";
  }
}

/**
 * A `LAROUX_KEYS` or `LAROUX_SECRET` value that does not parse. The message
 * names the entry or the kid, never the key.
 */
export class KeyringError extends StartupError {
  constructor(message: string) {
    super(message);
    this.name = "KeyringError";
  }
}

/** Why a sealed value did not open. */
export type SealFailure =
  | "plaintext"
  | "format"
  | "tampered"
  | "unknown-kid"
  | "expired";

/**
 * A sealed value that did not open. A plaintext, malformed or tampered value
 * is a forgery (400); a kid the keyring lacks or an expired seal comes from
 * another build or keyring (409 with `x-laroux-seal`), so the page reloads
 * once (doc-3 sections 4.4 and 6.3).
 */
export class SealError extends RejectError {
  readonly reason: SealFailure;

  constructor(reason: SealFailure) {
    const skew = reason === "unknown-kid" || reason === "expired";

    super(
      skew ? 409 : 400,
      `a sealed value failed to open: ${reason}`,
      skew ? { "x-laroux-seal": reason } : {},
    );
    this.name = "SealError";
    this.reason = reason;
  }
}
