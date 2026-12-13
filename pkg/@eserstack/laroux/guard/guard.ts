// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The request guard of laroux's endpoints (doc-3 section 5, decision-60).
 *
 * `guardActionRequest` decides from the request's method, Fetch Metadata,
 * Origin and content type whether an endpoint of a given kind may serve
 * it. It reads no body, holds no state and imports nothing, so dispatch in
 * the rsc graph and laroux-server's runtime call the same function.
 *
 * The rows:
 * - unsafe requests to an action (`rsc`, `json`) and the POST forms of
 *   `query` and `island`: a navigate-mode request fails, Sec-Fetch-Site
 *   decides when present, the Origin when it is not, and a request with
 *   neither fails unless the action opts in with `headerless: "allow"`;
 * - `form-page`, a no-JS POST to a page: multipart, a same-origin
 *   navigation into a document or a frame, or the canonical Origin when the
 *   browser sends no Fetch Metadata. This row follows Chromium 159 and
 *   WebKit 27.2 (TASK-283); it stays provisional until Firefox is recorded;
 * - the GET forms of `query` and `island`: a navigation or a document
 *   request gets 404, everything else passes, headerless requests included,
 *   because these endpoints have no side effects.
 *
 * @module
 */

/** The endpoint a request reached. */
export type GuardKind = "rsc" | "query" | "json" | "island" | "form-page";

/** Who counts as the app itself. */
export type GuardPolicy = {
  /**
   * The origin the app is served at, such as `https://example.com`. Without
   * it the request's own origin is expected, read from its URL, or from
   * `X-Forwarded-Host` and `X-Forwarded-Proto` with `trustProxy`.
   */
  readonly canonicalOrigin?: string;
  /**
   * Reverse-proxy origins that also serve the app. This is not CORS:
   * laroux answers no preflight, and `x-rsc-action` forces one for any
   * cross-origin fetch.
   */
  readonly allowedOrigins?: readonly string[];
  /** Lets Sec-Fetch-Site `same-site` through on unsafe requests. */
  readonly allowSameSite?: boolean;
  /**
   * Reads the expected origin from `X-Forwarded-Host` and
   * `X-Forwarded-Proto`. Set it only when a proxy you run writes them.
   */
  readonly trustProxy?: boolean;
};

/** What dispatch knows about the action when the guard runs. */
export type GuardOptions = {
  /** The action's opt-in for requests with neither Origin nor Fetch Metadata. */
  readonly headerless?: "allow" | "reject";
  /** The action id, null for a no-JS post, whose id is in the body. */
  readonly actionId?: string | null;
};

/** Why the guard refused a request. */
export type GuardReason =
  | "navigate-mode"
  | "document-request"
  | "cross-site"
  | "same-site"
  | "null-origin"
  | "malformed-origin"
  | "origin-mismatch"
  | "headerless"
  | "fetch-mode"
  | "fetch-dest"
  | "missing-action-header"
  | "content-type";

/** The guard's answer: pass, or a status with its client code and reason. */
export type GuardDecision =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly status: 400 | 403 | 404 | 415;
      readonly code:
        | "BAD_REQUEST"
        | "FORBIDDEN"
        | "NOT_FOUND"
        | "UNSUPPORTED_MEDIA_TYPE";
      readonly reason: GuardReason;
    };

const PASS: GuardDecision = Object.freeze({ ok: true });

const CODES = {
  400: "BAD_REQUEST",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  415: "UNSUPPORTED_MEDIA_TYPE",
} as const;

const refuse = (
  status: 400 | 403 | 404 | 415,
  reason: GuardReason,
): GuardDecision => ({ ok: false, status, code: CODES[status], reason });

/**
 * The serialized origin of `value` when `value` is exactly one (scheme,
 * host and an optional port, nothing else), otherwise null.
 */
const originOf = (value: string): string | null => {
  if (!URL.canParse(value)) {
    return null;
  }

  const url = new URL(value);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return null;
  }

  return url.origin === value.toLowerCase() ? url.origin : null;
};

/** A policy whose origins are parsed. */
type CompiledPolicy = {
  readonly canonical: string | null;
  readonly allowed: ReadonlySet<string>;
  readonly allowSameSite: boolean;
  readonly trustProxy: boolean;
};

const compilePolicy = (policy: GuardPolicy): CompiledPolicy => {
  const parse = (value: string, field: string): string => {
    const origin = originOf(value);

    if (origin === null) {
      throw new TypeError(
        `laroux guard: ${field} "${value}" is not an origin (scheme, host and port, no path)`,
      );
    }

    return origin;
  };

  return {
    canonical:
      policy.canonicalOrigin === undefined
        ? null
        : parse(policy.canonicalOrigin, "canonicalOrigin"),
    allowed: new Set(
      (policy.allowedOrigins ?? []).map((value) =>
        parse(value, "allowedOrigins entry"),
      ),
    ),
    allowSameSite: policy.allowSameSite === true,
    trustProxy: policy.trustProxy === true,
  };
};

/** The first value of a comma-separated forwarded header, trimmed. */
const firstForwarded = (value: string | null): string | null => {
  if (value === null) {
    return null;
  }

  const first = value.split(",")[0]?.trim() ?? "";

  return first === "" ? null : first;
};

/**
 * The origin the app expects: the canonical origin, or the request's own,
 * with the forwarded host and proto only under `trustProxy`. Null when the
 * forwarded values do not form an origin, so the request fails.
 */
const expectedOrigin = (
  request: Request,
  policy: CompiledPolicy,
): string | null => {
  if (policy.canonical !== null) {
    return policy.canonical;
  }

  const url = new URL(request.url);

  if (!policy.trustProxy) {
    return url.origin;
  }

  const proto =
    firstForwarded(request.headers.get("x-forwarded-proto")) ??
    url.protocol.slice(0, -1);
  const host =
    firstForwarded(request.headers.get("x-forwarded-host")) ?? url.host;

  return originOf(`${proto}://${host}`.toLowerCase());
};

const mediaTypeOf = (request: Request): string =>
  (request.headers.get("content-type") ?? "")
    .split(";")[0]
    ?.trim()
    .toLowerCase() ?? "";

const isGet = (request: Request): boolean =>
  request.method === "GET" || request.method === "HEAD";

/** The GET forms of `query` and `island`. */
const guardSafe = (request: Request): GuardDecision => {
  if (request.headers.get("sec-fetch-mode") === "navigate") {
    return refuse(404, "navigate-mode");
  }

  if (request.headers.get("sec-fetch-dest") === "document") {
    return refuse(404, "document-request");
  }

  return PASS;
};

/** The origin checks of an unsafe request to an action, query or island. */
const guardUnsafeOrigin = (
  request: Request,
  policy: CompiledPolicy,
  options: GuardOptions,
): GuardDecision => {
  const headers = request.headers;

  if (headers.get("sec-fetch-mode") === "navigate") {
    return refuse(403, "navigate-mode");
  }

  const origin = headers.get("origin");

  if (origin === "null") {
    return refuse(403, "null-origin");
  }

  const site = headers.get("sec-fetch-site");

  if (site !== null) {
    if (site === "same-origin" || site === "none") {
      return PASS;
    }

    if (site === "same-site") {
      return policy.allowSameSite ? PASS : refuse(403, "same-site");
    }

    return refuse(403, "cross-site");
  }

  if (origin !== null) {
    const parsed = originOf(origin);

    if (parsed === null) {
      return refuse(403, "malformed-origin");
    }

    return parsed === expectedOrigin(request, policy) ||
      policy.allowed.has(parsed)
      ? PASS
      : refuse(403, "origin-mismatch");
  }

  return options.headerless === "allow" ? PASS : refuse(403, "headerless");
};

/** The content rules of an unsafe request, once its origin passed. */
const guardUnsafeContent = (
  request: Request,
  kind: Exclude<GuardKind, "form-page">,
): GuardDecision => {
  const type = mediaTypeOf(request);

  if (kind === "rsc") {
    if ((request.headers.get("x-rsc-action") ?? "") === "") {
      return refuse(400, "missing-action-header");
    }

    return type === "text/plain" || type === "multipart/form-data"
      ? PASS
      : refuse(415, "content-type");
  }

  if (kind === "json") {
    return type === "application/json" ? PASS : refuse(415, "content-type");
  }

  // query and island POSTs: dispatch reads their bodies; a urlencoded body
  // is what a plain cross-site HTML form sends, so it never gets that far.
  return type === "application/x-www-form-urlencoded"
    ? refuse(415, "content-type")
    : PASS;
};

/**
 * A no-JS POST to a page. Provisional: the Fetch Metadata values follow
 * Chromium 159 and WebKit 27.2 (TASK-283); Firefox is not recorded yet.
 */
const guardFormPage = (
  request: Request,
  policy: CompiledPolicy,
  options: GuardOptions,
): GuardDecision => {
  if (mediaTypeOf(request) !== "multipart/form-data") {
    return refuse(415, "content-type");
  }

  const headers = request.headers;
  const site = headers.get("sec-fetch-site");

  if (site !== null) {
    if (site !== "same-origin") {
      return refuse(403, site === "same-site" ? "same-site" : "cross-site");
    }

    if (headers.get("sec-fetch-mode") !== "navigate") {
      return refuse(403, "fetch-mode");
    }

    // `iframe` and `frame` are forms in embeds; the default
    // `frame-ancestors 'self'` limits them to same-origin frames.
    const dest = headers.get("sec-fetch-dest");

    return dest === "document" || dest === "iframe" || dest === "frame"
      ? PASS
      : refuse(403, "fetch-dest");
  }

  const origin = headers.get("origin");

  if (origin !== null) {
    if (origin === "null") {
      return refuse(403, "null-origin");
    }

    const parsed = originOf(origin);

    if (parsed === null) {
      return refuse(403, "malformed-origin");
    }

    return parsed === expectedOrigin(request, policy)
      ? PASS
      : refuse(403, "origin-mismatch");
  }

  return options.headerless === "allow" ? PASS : refuse(403, "headerless");
};

const decide = (
  request: Request,
  policy: CompiledPolicy,
  kind: GuardKind,
  options: GuardOptions,
): GuardDecision => {
  if (kind === "form-page") {
    return guardFormPage(request, policy, options);
  }

  if ((kind === "query" || kind === "island") && isGet(request)) {
    return guardSafe(request);
  }

  const origin = guardUnsafeOrigin(request, policy, options);

  return origin.ok ? guardUnsafeContent(request, kind) : origin;
};

/**
 * Decides whether an endpoint of `kind` may serve `request`. Pure: it
 * reads the method and headers only, and the same request always gets the
 * same answer. Throws a TypeError when the policy names a malformed origin.
 *
 * @example
 * ```typescript
 * const decision = guard.guardActionRequest(
 *   request,
 *   { canonicalOrigin: "https://example.com" },
 *   "rsc",
 * );
 * ```
 */
export const guardActionRequest = (
  request: Request,
  policy: GuardPolicy,
  kind: GuardKind,
  options: GuardOptions = {},
): GuardDecision => decide(request, compilePolicy(policy), kind, options);

/**
 * The dev line of a headerless rejection (decision-60): the action, the
 * missing headers and the opt-in.
 */
export const headerlessLogLine = (
  kind: GuardKind,
  actionId: string | null,
): string => {
  const target =
    actionId === null ? `a ${kind} request` : `action ${actionId} (${kind})`;
  const fix =
    kind === "form-page"
      ? "Send an Origin header that matches the app's origin."
      : 'Send an Origin header that matches the app\'s origin, or set headerless: "allow" on the action to accept such requests.';

  return `laroux: 403 FORBIDDEN for ${target}: the request has neither an Origin nor a Sec-Fetch-Site header. ${fix}`;
};

/** The options of {@link createActionGuard}. */
export type ActionGuardOptions = {
  /** The `x-laroux-build` value every refusal carries. */
  readonly build: string;
  /** In dev, each headerless rejection logs one line through `log`. */
  readonly dev?: { readonly log: (line: string) => void };
};

/**
 * The guard dispatch takes (`RscRuntimeOptions.guard`): null lets the
 * request through, a Response refuses it with the status as text, the
 * client code as body and `x-laroux-build`. The policy is parsed once, so a
 * malformed origin fails at startup.
 *
 * @example
 * ```typescript
 * const actionGuard = guard.createActionGuard(
 *   { canonicalOrigin: "https://example.com" },
 *   { build: "b1~f1", dev: { log: (line) => logger.warn(line) } },
 * );
 * ```
 */
export const createActionGuard = (
  policy: GuardPolicy,
  options: ActionGuardOptions,
): ((
  request: Request,
  kind: GuardKind,
  guardOptions?: GuardOptions,
) => Response | null) => {
  const compiled = compilePolicy(policy);

  return (request, kind, guardOptions = {}) => {
    const decision = decide(request, compiled, kind, guardOptions);

    if (decision.ok) {
      return null;
    }

    if (decision.reason === "headerless" && options.dev !== undefined) {
      options.dev.log(headerlessLogLine(kind, guardOptions.actionId ?? null));
    }

    return new Response(decision.code, {
      status: decision.status,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "x-content-type-options": "nosniff",
        "cache-control": "no-store",
        "x-laroux-build": options.build,
      },
    });
  };
};
