// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Test support: server functions registered the way the transforms register
 * them, a reference table and a binding manifest over them, and the runtime.
 */

import * as actionMeta from "../action-meta.ts";
import * as dispatch from "../dispatch.ts";
import * as envelope from "../envelope.ts";
import type * as flightTypes from "../flight.ts";
import * as references from "../reference-table.ts";
import * as requestStore from "../request-store.ts";
import * as sealedBound from "../sealed-bound.ts";
import * as ids from "../transforms/ids.ts";

/** What the handlers saw, in call order. */
export type Calls = { name: string; args: unknown[] }[];

const idOf = async (name: string, flags = 0): Promise<string> =>
  await ids.deriveId({
    kind: "action",
    salt: "laroux-test",
    path: "app/actions.ts",
    exportName: name,
    flags,
  });

/** The ids of the test actions. */
export type ActionIds = Readonly<Record<
  | "plain"
  | "sealed"
  | "takesFn"
  | "state"
  | "parallel"
  | "refresh"
  | "redirect"
  | "json"
  | "guarded"
  | "raw"
  | "expected"
  | "unexpected"
  | "admin"
  | "formEcho"
  | "headerless",
  string
>>;

export type TestApp = {
  readonly ids: ActionIds;
  readonly calls: Calls;
  readonly runtime: dispatch.RscRuntime;
  /** The order pre middleware and body reads happened in. */
  readonly order: string[];
};

/** Builds the actions, registers them with Flight and creates the runtime. */
export const createTestApp = async (
  flight: flightTypes.FlightServer,
  options: { readonly guard?: dispatch.ActionGuard } = {},
): Promise<TestApp> => {
  const calls: Calls = [];
  const order: string[] = [];
  const register = dispatch.createRegister(flight);
  const F = ids.ActionFlags;
  const idList = {
    plain: await idOf("plain"),
    sealed: await idOf("$$inline:Page:remove", F.sealedBound),
    takesFn: await idOf("takesFn"),
    state: await idOf("state", F.state | F.prevStateOpaque),
    parallel: await idOf("parallel", F.parallel),
    refresh: await idOf("refresh"),
    redirect: await idOf("redirect"),
    json: await idOf("json", F.jsonAccept),
    guarded: await idOf("guarded"),
    raw: await idOf("raw"),
    expected: await idOf("expected"),
    unexpected: await idOf("unexpected"),
    admin: await idOf("admin"),
    formEcho: await idOf("formEcho"),
    headerless: await idOf("headerless"),
  };

  const record = (name: string, args: unknown[]): void => {
    calls.push({ name, args });
  };

  const handlers: Record<keyof typeof idList, (...args: never[]) => unknown> = {
    plain: (...args: unknown[]) => {
      record("plain", args);

      return `saved ${String(args[0])}`;
    },
    // The form the inline transform writes: the hoisted function opens its
    // sealed closure values first.
    sealed: async (sealed: unknown, ...args: unknown[]) => {
      const [item] = await sealedBound.unsealBound(sealed, idList.sealed);

      record("sealed", [item, ...args]);

      return `removed ${String(item)}`;
    },
    takesFn: async (fn: unknown) => {
      record("takesFn", []);

      return typeof fn === "function" ? await fn() : null;
    },
    state: (prev: unknown, form: unknown) => {
      record("state", [prev, form instanceof FormData ? [...form.keys()] : form]);

      return { count: 1 };
    },
    parallel: () => {
      record("parallel", []);
      requestStore.recordEffect(requestStore.currentRequest(), {
        kind: "refresh",
      });

      return "done";
    },
    refresh: () => {
      record("refresh", []);
      requestStore.recordEffect(requestStore.currentRequest(), {
        kind: "invalidate",
        tags: ["cart"],
      });

      return "refreshed";
    },
    redirect: () => {
      record("redirect", []);
      throw envelope.createControlSignal({
        kind: "redirect",
        location: "/done",
        status: 303,
      });
    },
    json: (input: unknown) => {
      record("json", [input]);

      return { echo: input };
    },
    guarded: actionMeta.attachActionMeta(
      (...args: unknown[]) => {
        record("guarded", [
          args,
          requestStore.currentRequest().actionContext,
        ]);

        return "guarded";
      },
      {
        use: [
          {
            phase: "pre",
            run: async ({ next, request }) => {
              order.push("pre");

              return request.headers.get("x-stop") === "1"
                ? "stopped"
                : await next({ user: "ada" });
            },
          },
          {
            phase: "post",
            run: async ({ next, input }) => {
              order.push(`post ${JSON.stringify(input)}`);

              return await next({ checked: true });
            },
          },
        ],
        validateInput: (args) => args.map((value) => String(value).trim()),
        validateOutput: (value) => `${String(value)}!`,
        limits: { body: 64 },
      },
    ),
    raw: () =>
      new Response("file", {
        headers: {
          "content-type": "text/csv",
          "set-cookie": "stolen=1",
        },
      }),
    expected: () => {
      const error = new Error("the cart is empty");

      Object.defineProperties(error, {
        [envelope.ACTION_ERROR]: { value: true },
        code: { value: "CART_EMPTY" },
        status: { value: 422 },
      });

      throw error;
    },
    unexpected: () => {
      throw new Error("database password is hunter2");
    },
    admin: () => "admin",
    formEcho: (...args: unknown[]) => {
      const form = args.at(-1);

      record("formEcho", [form instanceof FormData ? [...form.keys()] : form]);

      return "echoed";
    },
    headerless: actionMeta.attachActionMeta(
      (...args: unknown[]) => {
        record("headerless", args);

        return "headerless";
      },
      { headerless: "allow" },
    ),
  };

  const modules = Object.fromEntries(
    Object.entries(idList).map(([name, id]) => [
      id,
      register(handlers[name as keyof typeof idList], id),
    ]),
  );

  const table = references.createReferenceTable(
    Object.entries(modules).map(([id, fn]) => [
      id,
      { exportName: "fn", load: () => Promise.resolve({ fn }) },
    ]),
  );
  const bindings: Record<string, string[]> = Object.fromEntries(
    Object.values(idList).map((id) => [id, ["/"]]),
  );

  bindings[idList.admin] = ["/admin"];

  const runtime = dispatch.createRscRuntime({
    flight,
    references: table,
    bindings,
    clientManifest: {},
    guard: options.guard ?? (() => null),
  });

  return { ids: idList, calls, runtime, order };
};
