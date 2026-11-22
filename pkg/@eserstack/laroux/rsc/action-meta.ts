// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * What the action helpers (`defineAction`, `defineQuery`) attach to the
 * server function they return, and the middleware runner dispatch and the
 * handler wrapper share (doc-3 sections 7.2 and 7.6). A plain "use server"
 * function has no meta and runs with the defaults.
 *
 * @module
 */

/** The key the meta lives under, on the function itself. */
export const ACTION_META: unique symbol = Symbol.for("laroux.action.meta");

/** What middleware has added so far. */
export type MiddlewareContext = Readonly<Record<string, unknown>>;

export type MiddlewareArgs = {
  readonly ctx: MiddlewareContext;
  /** The validated arguments in the post phase; undefined in the pre phase. */
  readonly input: unknown;
  readonly request: Request;
  readonly actionId: string;
  /** Runs the rest of the chain with these additions to the context. */
  next(additions?: Readonly<Record<string, unknown>>): Promise<unknown>;
};

/**
 * Runs `pre` (default), before the body is decoded, or `post`, after decode
 * and input validation. Returning without calling `next` answers with that
 * value instead of running the handler.
 */
export type Middleware = {
  readonly phase?: "pre" | "post";
  run(args: MiddlewareArgs): unknown;
};

/** Per-action overrides of the decoder limits (section 7.9). */
export type ActionLimits = {
  readonly body?: number;
  readonly parts?: number;
  readonly files?: number;
  readonly fileSize?: number;
};

export type ActionMeta = {
  readonly use?: readonly Middleware[];
  /** Validates the call's arguments and returns the ones the handler gets. */
  validateInput?(
    args: readonly unknown[],
  ): readonly unknown[] | Promise<readonly unknown[]>;
  /** Validates the handler's result and returns what the caller gets. */
  validateOutput?(value: unknown): unknown;
  readonly limits?: ActionLimits;
  /** `"allow"` lets unsafe requests without Origin or Fetch Metadata in. */
  readonly headerless?: "allow" | "reject";
  /** A no-JS post may answer with an HTML Response (section 7.8). */
  readonly allowDocumentResponse?: boolean;
};

/** Attaches meta to a server function and returns the function. */
export const attachActionMeta = <T extends (...args: never[]) => unknown>(
  fn: T,
  meta: ActionMeta,
): T => {
  Object.defineProperty(fn, ACTION_META, {
    value: Object.freeze({ ...meta }),
    configurable: false,
    enumerable: false,
    writable: false,
  });

  return fn;
};

/** The meta of a server function, or null. */
export const actionMetaOf = (fn: unknown): ActionMeta | null => {
  if (typeof fn !== "function" || !Object.hasOwn(fn, ACTION_META)) {
    return null;
  }

  return (fn as unknown as Record<symbol, ActionMeta>)[ACTION_META] ?? null;
};

export type MiddlewareRun = {
  readonly chain: readonly Middleware[];
  readonly phase: "pre" | "post";
  readonly ctx: MiddlewareContext;
  readonly input: unknown;
  readonly request: Request;
  readonly actionId: string;
  /** Called with the context each `next` builds. */
  readonly onContext?: (ctx: MiddlewareContext) => void;
  /** The rest of the work: decode and the handler, or the handler. */
  readonly inner: (ctx: MiddlewareContext) => Promise<unknown>;
};

/** Runs the middleware of one phase around `inner`. */
export const runMiddleware = async (run: MiddlewareRun): Promise<unknown> => {
  const chain = run.chain.filter(
    (middleware) => (middleware.phase ?? "pre") === run.phase,
  );

  const step = async (
    index: number,
    ctx: MiddlewareContext,
  ): Promise<unknown> => {
    const middleware = chain[index];

    run.onContext?.(ctx);

    if (middleware === undefined) {
      return await run.inner(ctx);
    }

    let called = false;

    return await middleware.run({
      ctx,
      input: run.input,
      request: run.request,
      actionId: run.actionId,
      next: async (additions) => {
        if (called) {
          throw new Error("laroux: a middleware called next() twice");
        }

        called = true;

        return await step(
          index + 1,
          Object.freeze({ ...ctx, ...(additions ?? {}) }),
        );
      },
    });
  };

  return await step(0, run.ctx);
};
