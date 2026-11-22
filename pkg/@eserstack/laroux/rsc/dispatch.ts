// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Action dispatch (doc-3 sections 4.2, 4.4, 7.1 to 7.4 and 7.8): the JS
 * call, the no-JS form post and the JSON endpoint.
 *
 * The order of each is: id checks and route binding before the body is
 * read, the guard, the segments' `onAction` hooks and the action's pre
 * middleware, then the body read under its cap, the decode, and the handler
 * wrapper (unseal, prevState marker, `$ACTION_` field removal, input
 * validation, post middleware, the handler, output validation). The
 * envelope carries what the action changed.
 *
 * @module
 */

import * as actionMeta from "./action-meta.ts";
import * as body from "./body.ts";
import * as envelope from "./envelope.ts";
import * as errors from "./errors.ts";
import type * as flightTypes from "./flight.ts";
import * as host from "./host.ts";
import * as references from "./reference-table.ts";
import * as requestStore from "./request-store.ts";
import * as responses from "./responses.ts";
import * as sealedBound from "./sealed-bound.ts";
import * as ids from "./transforms/ids.ts";

/** The route a request matched. */
export type RouteMatch = {
  /** The page path. */
  readonly path: string;
  /** The segments the path renders, root first. */
  readonly segments: readonly string[];
};

/**
 * Action and Defer ids to the route segments whose module graphs reach them
 * (section 7.4).
 */
export type BindingManifest = Readonly<Record<string, readonly string[]>>;

/** The guard kinds dispatch calls (section 5). */
export type ActionGuardKind = "rsc" | "form-page" | "json";

/**
 * The guard (`guardActionRequest` of /guard): a Response refuses the
 * request, null lets it through.
 */
export type ActionGuard = (
  request: Request,
  kind: ActionGuardKind,
  options: {
    readonly headerless: "allow" | "reject";
    readonly actionId: string | null;
  },
) => Response | null | Promise<Response | null>;

/** A segment's `onAction` export: runs before decoding; a Response answers. */
export type OnActionHook = (args: {
  readonly request: Request;
  readonly actionId: string;
  readonly kind: "rsc" | "form" | "json";
}) => unknown;

/** The value React's `useActionState` gets as prevState in opaque mode. */
export const OPAQUE_PREV_STATE: Readonly<Record<string, never>> = Object.freeze(
  Object.create(null),
);

export type RscRuntimeOptions = {
  readonly flight: flightTypes.FlightServer;
  readonly references: references.ReferenceTable;
  readonly bindings: BindingManifest;
  readonly clientManifest: unknown;
  readonly guard: ActionGuard;
  readonly limits?: Partial<body.BodyLimits>;
  /** Unexpected errors, with the digest the client sees. */
  readonly onError?: (
    error: unknown,
    info: { readonly digest: string; readonly actionId: string | null },
  ) => void;
};

export type DispatchContext = {
  readonly route: RouteMatch;
  /** The `onAction` exports of the route's proxy.ts chain, root first. */
  readonly onAction?: readonly OnActionHook[];
  /** Renders the page of a same-origin URL for the envelope's `tree`. */
  readonly renderTree?: (url: URL) => unknown;
};

/** What a no-JS post leads to. */
export type FormPostResult =
  | { readonly type: "response"; readonly response: Response }
  | {
      /** Render the page with this form state (getActionResult is filled). */
      readonly type: "render";
      readonly actionId: string;
      readonly formState: unknown;
    };

export type RscRuntime = {
  /** The serverManifest for decodeReply and decodeAction. */
  readonly serverManifest: Readonly<
    Record<string, references.ServerManifestEntry>
  >;
  /** Flight's `__webpack_require__`, with the handler wrapper. */
  readonly require: (id: unknown) => Promise<Readonly<Record<string, unknown>>>;
  /** Flight's `__webpack_chunk_load__`. */
  readonly loadChunk: () => Promise<void>;
  /** The body cap of a request, known before any read (section 3.2). */
  resolveBodyCap(request: Request): Promise<number>;
  /** `POST <path>/_.rsc` with `x-rsc-action: <id>`. */
  dispatchAction(context: DispatchContext): Promise<Response>;
  /** A no-JS `POST <path>` with React's `$ACTION_` fields. */
  dispatchFormPost(context: DispatchContext): Promise<FormPostResult>;
  /** `POST /_laroux/a/<id>` for actions with `accept: "json"`. */
  dispatchJson(context: {
    readonly actionId: string;
    readonly onAction?: readonly OnActionHook[];
  }): Promise<Response>;
};

type LoadedAction = {
  readonly id: string;
  readonly fn: (...args: unknown[]) => unknown;
  readonly meta: actionMeta.ActionMeta | null;
  readonly flags: number;
};

const newDigest = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

const stripActionFields = (value: unknown): unknown => {
  if (!(value instanceof FormData)) {
    return value;
  }

  const form = new FormData();

  for (const [key, entry] of value) {
    if (!key.startsWith("$ACTION_")) {
      form.append(key, entry);
    }
  }

  return form;
};

/**
 * The handler wrapper, which runs on every path that reaches a server
 * function from the client (RPC, `$h` in arguments, `$ACTION_REF_`): the
 * sealed first argument is opened before anything else, opaque prevState is
 * replaced by a marker, React's `$ACTION_` fields leave FormData arguments,
 * and then input validation, post middleware, the handler and output
 * validation run.
 */
const wrapHandler = (
  fn: (...args: unknown[]) => unknown,
  id: string,
  meta: actionMeta.ActionMeta | null,
): ((...args: unknown[]) => unknown) => {
  const flags = ids.readIdFlags(id) ?? 0;
  const sealed = (flags & ids.ActionFlags.sealedBound) !== 0;
  const opaque =
    (flags & ids.ActionFlags.state) !== 0 &&
    (flags & ids.ActionFlags.prevStateOpaque) !== 0;

  return async function larouxServerFunction(
    this: unknown,
    ...args: unknown[]
  ): Promise<unknown> {
    const state = requestStore.currentRequest("rsc");
    let rest = args;

    if (sealed) {
      const [first, ...others] = args;
      const values = await sealedBound.openBound(state, first, id);

      rest = [sealedBound.openedSeal(id, values), ...others];
    }

    if (opaque) {
      const index = sealed ? 1 : 0;

      rest = rest.map((value, at) =>
        at === index ? OPAQUE_PREV_STATE : value,
      );
    }

    rest = rest.map(stripActionFields);

    const input =
      meta?.validateInput === undefined ? rest : await meta.validateInput(rest);
    const result = await actionMeta.runMiddleware({
      chain: meta?.use ?? [],
      phase: "post",
      ctx: state.actionContext,
      input,
      request: state.request,
      actionId: id,
      onContext: (ctx) => {
        state.actionContext = ctx;
      },
      inner: async () => await fn.apply(this, [...input]),
    });

    return meta?.validateOutput === undefined
      ? result
      : await meta.validateOutput(result);
  };
};

const NO_JS_ID = "$ACTION_ID_";
const NO_JS_REF = "$ACTION_REF_";

/** The action id a no-JS form names, from `$ACTION_ID_` or `$ACTION_REF_`. */
export const formActionId = (form: FormData): string | null => {
  for (const key of form.keys()) {
    if (key.startsWith(NO_JS_ID)) {
      return key.slice(NO_JS_ID.length);
    }

    if (key.startsWith(NO_JS_REF)) {
      const meta = form.get(`$ACTION_${key.slice(NO_JS_REF.length)}:0`);

      if (typeof meta !== "string") {
        return null;
      }

      try {
        const parsed: unknown = JSON.parse(meta);
        const id =
          typeof parsed === "object" && parsed !== null
            ? (parsed as { id?: unknown }).id
            : undefined;

        return typeof id === "string" ? id : null;
      } catch {
        return null;
      }
    }
  }

  return null;
};

/** Creates the runtime of one rsc build. */
export const createRscRuntime = (options: RscRuntimeOptions): RscRuntime => {
  const limits: body.BodyLimits = { ...body.DEFAULT_LIMITS, ...options.limits };
  const metaById = new Map<string, actionMeta.ActionMeta | null>();
  const serverManifest = references.createServerManifest(options.references);
  const require = references.createServerRequire(
    options.references,
    (fn, id) => {
      const meta = actionMeta.actionMetaOf(fn);

      metaById.set(id, meta);

      return wrapHandler(fn, id, meta);
    },
  );

  const unknownAction = (): errors.RejectError =>
    new errors.RejectError(409, "the build does not know this action", {
      "x-laroux-action-unknown": "1",
    });

  /** Checks an id against the table and binding without importing anything. */
  const checkId = (id: unknown, route: RouteMatch | null): string => {
    if (!references.isWellFormedId(id)) {
      throw new errors.RejectError(400, "the request names no action id");
    }

    if (references.lookupReference(options.references, id) === null) {
      throw unknownAction();
    }

    if (route !== null) {
      const bound = Object.hasOwn(options.bindings, id)
        ? (options.bindings[id] ?? [])
        : [];

      if (!route.segments.some((segment) => bound.includes(segment))) {
        throw new errors.RejectError(
          404,
          "the action is not bound to this route",
        );
      }
    }

    return id;
  };

  const loadAction = async (id: string): Promise<LoadedAction> => {
    const entry = references.lookupReference(options.references, id);
    const module = await require(id);
    const fn = entry === null ? undefined : module[entry.exportName];

    if (typeof fn !== "function") {
      throw unknownAction();
    }

    return {
      id,
      fn: fn as (...args: unknown[]) => unknown,
      meta: metaById.get(id) ?? null,
      flags: ids.readIdFlags(id) ?? 0,
    };
  };

  const limitsOf = (meta: actionMeta.ActionMeta | null): body.BodyLimits => ({
    ...limits,
    ...meta?.limits,
  });

  const runHooks = async (
    hooks: readonly OnActionHook[],
    request: Request,
    actionId: string,
    kind: "rsc" | "form" | "json",
  ): Promise<Response | null> => {
    for (const hook of hooks) {
      // Hooks run in order, root first: one may answer for the rest.
      // oxlint-disable-next-line no-await-in-loop
      const answer = await hook({ request, actionId, kind });

      if (answer instanceof Response) {
        return answer;
      }
    }

    return null;
  };

  const runPre = async (
    state: requestStore.RequestState,
    action: LoadedAction,
    inner: () => Promise<unknown>,
  ): Promise<unknown> =>
    await actionMeta.runMiddleware({
      chain: action.meta?.use ?? [],
      phase: "pre",
      ctx: state.actionContext,
      input: undefined,
      request: state.request,
      actionId: action.id,
      onContext: (ctx) => {
        state.actionContext = ctx;
      },
      inner,
    });

  const reportUnexpected = (
    error: unknown,
    actionId: string | null,
  ): string => {
    const digest = newDigest();

    options.onError?.(error, { digest, actionId });

    return digest;
  };

  const sameOriginUrl = (
    state: requestStore.RequestState,
    location: string,
  ): URL | null => {
    const url = new URL(location, state.url);

    return url.origin === state.url.origin ? url : null;
  };

  const startAction = (
    state: requestStore.RequestState,
    action: LoadedAction,
  ): void => {
    state.writes = true;
    state.parallel = (action.flags & ids.ActionFlags.parallel) !== 0;
  };

  const invalidationOf = (
    state: requestStore.RequestState,
  ): envelope.Invalidation => ({
    tags: [...state.effects.invalidateTags],
    paths: [...state.effects.invalidatePaths],
  });

  const dispatchAction = async (
    context: DispatchContext,
  ): Promise<Response> => {
    const state = requestStore.currentRequest("rsc");
    const { request } = state;
    const build = host.buildHeaderOf(state.host);
    const temporaryReferences = options.flight.createTemporaryReferenceSet();
    let actionId: string | null = null;
    let result: envelope.EnvelopeParts<unknown, unknown>["result"];
    let redirect: string | undefined;
    let outcome: envelope.ActionOutcome;

    try {
      actionId = checkId(request.headers.get("x-rsc-action"), context.route);

      const action = await loadAction(actionId);
      const denied = await options.guard(request, "rsc", {
        headerless: action.meta?.headerless ?? "reject",
        actionId,
      });

      if (denied !== null) {
        return denied;
      }

      const hooked = await runHooks(
        context.onAction ?? [],
        request,
        actionId,
        "rsc",
      );

      if (hooked !== null) {
        return hooked;
      }

      startAction(state, action);

      const data = await runPre(state, action, async () => {
        const read = await body.readBody(request, limitsOf(action.meta));
        const args = await options.flight.decodeReply(read, serverManifest, {
          temporaryReferences,
          arraySizeLimit: limits.replyArraySize,
        });

        if (!Array.isArray(args)) {
          throw new errors.RejectError(400, "the reply holds no arguments");
        }

        return await action.fn(...args);
      });

      if (state.sealFailure !== null) {
        throw state.sealFailure;
      }

      if (data instanceof Response) {
        return responses.rawActionResponse(data, build);
      }

      result = { ok: true, data };
      outcome = "ok";
    } catch (error) {
      if (state.sealFailure !== null) {
        return responses.rejectResponse(state.sealFailure, build);
      }

      if (error instanceof errors.RejectError) {
        return responses.rejectResponse(error, build);
      }

      const signal = envelope.controlSignalOf(error);

      if (signal?.kind === "redirect" && !(state.parallel && state.dev)) {
        result = { ok: true, data: null };
        redirect = signal.location;
        outcome = "redirect";
      } else {
        const expected =
          envelope.isExpectedActionError(error) ||
          (signal !== null && signal.kind !== "redirect");
        const digest = expected ? "" : reportUnexpected(error, actionId);

        result = {
          ok: false,
          error: envelope.serializeActionError(error, digest),
        };
        outcome = "error";
      }
    }

    // A serial action that changed something, or redirected in process,
    // returns the new tree; a parallel one never does (section 7.4).
    let treeUrl: URL | null = null;

    if (redirect !== undefined) {
      treeUrl = sameOriginUrl(state, redirect);
    } else if (state.effects.refresh) {
      treeUrl = new URL(state.url);
      treeUrl.pathname = state.pagePath;
    }

    const tree =
      state.parallel || treeUrl === null || context.renderTree === undefined
        ? undefined
        : await context.renderTree(treeUrl);

    const headers = responses.flightHeaders("action", build);

    headers.set("x-laroux-action", outcome);

    const stream = options.flight.renderToReadableStream(
      envelope.createEnvelope({
        result,
        tree,
        redirect,
        invalidate: invalidationOf(state),
      }),
      options.clientManifest,
      {
        temporaryReferences,
        onError: (error) => reportUnexpected(error, actionId),
      },
    );

    return new Response(stream, { headers });
  };

  const dispatchFormPost = async (
    context: DispatchContext,
  ): Promise<FormPostResult> => {
    const state = requestStore.currentRequest("rsc");
    const { request } = state;
    const build = host.buildHeaderOf(state.host);
    const respond = (response: Response): FormPostResult => ({
      type: "response",
      response,
    });
    const stale = (header: Readonly<Record<string, string>>): FormPostResult =>
      respond(responses.staleFormResponse(state.pagePath, header, build));

    const denied = await options.guard(request, "form-page", {
      headerless: "reject",
      actionId: null,
    });

    if (denied !== null) {
      return respond(denied);
    }

    let actionId: string | null = null;

    try {
      const read = await body.readBody(request, limits);

      if (!(read instanceof FormData)) {
        throw new errors.RejectError(415, "a no-JS post must be multipart");
      }

      try {
        actionId = checkId(formActionId(read), context.route);
      } catch (error) {
        if (error instanceof errors.RejectError && error.status === 409) {
          return stale({ "x-laroux-action-unknown": "1" });
        }

        throw error;
      }

      const action = await loadAction(actionId);
      const hooked = await runHooks(
        context.onAction ?? [],
        request,
        actionId,
        "form",
      );

      if (hooked !== null) {
        return respond(hooked);
      }

      startAction(state, action);

      const data = await runPre(state, action, async () => {
        const decoded = options.flight.decodeAction(read, serverManifest);

        if (decoded === null) {
          throw new errors.RejectError(400, "the form names no action");
        }

        return await (
          await decoded
        )();
      });

      if (state.sealFailure !== null) {
        throw state.sealFailure;
      }

      if (data instanceof Response) {
        if (
          action.meta?.allowDocumentResponse !== true &&
          !responses.isSafeFormResponse(data)
        ) {
          throw new TypeError(
            "laroux: a no-JS post may answer with a Response only for a redirect, an attachment or a non-HTML type; set allowDocumentResponse to send a document",
          );
        }

        return respond(responses.rawActionResponse(data, build));
      }

      state.actionResults.set(actionId, { data });

      return {
        type: "render",
        actionId,
        formState: await options.flight.decodeFormState(
          data,
          read,
          serverManifest,
        ),
      };
    } catch (error) {
      const failure = state.sealFailure ?? error;

      if (failure instanceof errors.SealError && failure.status === 409) {
        return stale(failure.headers);
      }

      if (failure instanceof errors.RejectError) {
        return respond(responses.rejectResponse(failure, build));
      }

      const signal = envelope.controlSignalOf(error);

      if (signal?.kind === "redirect") {
        return respond(
          new Response(null, {
            status: 303,
            headers: {
              location: signal.location,
              "cache-control": "no-store",
              "x-laroux-build": build,
            },
          }),
        );
      }

      if (
        actionId !== null &&
        (envelope.isExpectedActionError(error) || signal !== null)
      ) {
        state.actionResults.set(actionId, {
          error: envelope.serializeActionError(error, ""),
        });

        return { type: "render", actionId, formState: null };
      }

      throw error;
    }
  };

  const dispatchJson = async (context: {
    readonly actionId: string;
    readonly onAction?: readonly OnActionHook[];
  }): Promise<Response> => {
    const state = requestStore.currentRequest("rsc");
    const { request } = state;
    const build = host.buildHeaderOf(state.host);
    const json = (
      status: number,
      value: unknown,
      outcome: envelope.ActionOutcome,
    ): Response =>
      new Response(JSON.stringify(value), {
        status,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "x-content-type-options": "nosniff",
          "cache-control": "private, no-store",
          "x-laroux-build": build,
          "x-laroux-action": outcome,
        },
      });

    try {
      const actionId = checkId(context.actionId, null);

      if (
        ((ids.readIdFlags(actionId) ?? 0) & ids.ActionFlags.jsonAccept) ===
        0
      ) {
        throw new errors.RejectError(404, "the action does not accept JSON");
      }

      const action = await loadAction(actionId);
      const denied = await options.guard(request, "json", {
        headerless: action.meta?.headerless ?? "reject",
        actionId,
      });

      if (denied !== null) {
        return denied;
      }

      const type = (request.headers.get("content-type") ?? "").toLowerCase();

      if (!type.startsWith("application/json")) {
        throw new errors.RejectError(
          415,
          "the JSON endpoint takes application/json",
        );
      }

      const hooked = await runHooks(
        context.onAction ?? [],
        request,
        actionId,
        "json",
      );

      if (hooked !== null) {
        return hooked;
      }

      startAction(state, action);

      try {
        const data = await runPre(state, action, async () => {
          const text = await body.readBody(request, limitsOf(action.meta));
          let input: unknown;

          try {
            input = JSON.parse(typeof text === "string" ? text : "");
          } catch {
            throw new errors.RejectError(400, "the body is not JSON");
          }

          return await action.fn(input);
        });

        if (data instanceof Response) {
          return responses.rawActionResponse(data, build);
        }

        return json(
          200,
          envelope.createEnvelope({
            result: { ok: true, data },
            invalidate: invalidationOf(state),
          }),
          "ok",
        );
      } catch (error) {
        if (error instanceof errors.RejectError) {
          throw error;
        }

        const signal = envelope.controlSignalOf(error);

        if (signal?.kind === "redirect") {
          return json(
            200,
            envelope.createEnvelope({
              result: { ok: true, data: null },
              redirect: signal.location,
              invalidate: invalidationOf(state),
            }),
            "redirect",
          );
        }

        const expected =
          envelope.isExpectedActionError(error) || signal !== null;
        const digest = expected ? "" : reportUnexpected(error, actionId);
        const status = envelope.isExpectedActionError(error)
          ? (error.status ?? 400)
          : expected
            ? 400
            : 500;

        return json(
          status,
          envelope.createEnvelope({
            result: {
              ok: false,
              error: envelope.serializeActionError(error, digest),
            },
          }),
          "error",
        );
      }
    } catch (error) {
      const failure = state.sealFailure ?? error;

      if (failure instanceof errors.RejectError) {
        return responses.rejectResponse(failure, build);
      }

      throw error;
    }
  };

  const resolveBodyCap = async (request: Request): Promise<number> => {
    if (request.method !== "POST") {
      return limits.body;
    }

    const url = new URL(request.url);
    const jsonId = /^\/_laroux\/a\/([A-Za-z0-9_-]{22})$/.exec(
      url.pathname,
    )?.[1];
    const id = jsonId ?? request.headers.get("x-rsc-action");

    // A no-JS page post always gets the global cap: its id is in the body.
    if (
      !references.isWellFormedId(id) ||
      references.lookupReference(options.references, id) === null
    ) {
      return limits.body;
    }

    await require(id);

    return metaById.get(id)?.limits?.body ?? limits.body;
  };

  return Object.freeze({
    serverManifest,
    require,
    loadChunk: references.loadServerChunk,
    resolveBodyCap,
    dispatchAction,
    dispatchFormPost,
    dispatchJson,
  });
};

/**
 * The `register` runtime of the "use server" transforms: registers a server
 * function under its id with Flight. Throws at module load for an export
 * that is not a function (section 7.1).
 */
export const createRegister = (
  flight: flightTypes.FlightServer,
): (<T>(fn: T, id: string) => T) => {
  return <T>(fn: T, id: string): T => {
    if (typeof fn !== "function") {
      throw new TypeError(
        `laroux: the server reference ${id} is not a function`,
      );
    }

    return flight.registerServerReference(fn, id, null);
  };
};
