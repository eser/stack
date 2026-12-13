// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// The Flight loader must register its resolve hook before React loads.
import * as flightLoader from "./testdata/flight.ts";
import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as guard from "../guard/mod.ts";
import * as dispatch from "./dispatch.ts";
import type * as envelope from "./envelope.ts";
import * as keyring from "./keyring.ts";
import * as requestStore from "./request-store.ts";
import * as seal from "./seal.ts";
import * as sealedBound from "./sealed-bound.ts";
import * as testActions from "./testdata/actions.ts";
import * as testHost from "./testdata/host.ts";

let flight!: Awaited<ReturnType<typeof flightLoader.loadFlightServer>>;
let client!: flightLoader.FlightClient;
let app!: testActions.TestApp;
let uninstall = (): void => {};
const store = requestStore.registerRequestStore("rsc");

nodeTest.before(async () => {
  flight = await flightLoader.loadFlightServer();
  client = await flightLoader.loadFlightClient();
  app = await testActions.createTestApp(flight);
  uninstall = flightLoader.installRequire(
    app.runtime.require,
    app.runtime.loadChunk,
  );
});

nodeTest.after(() => {
  uninstall();
  Reflect.deleteProperty(globalThis, requestStore.requestStoreKey("rsc"));
});

const ring = keyring.createKeyring(
  keyring.parseKeys(`k1:${testHost.testKey(1)}`),
);
const host = testHost.createTestHost(ring);
const ROOT: dispatch.DispatchContext = {
  route: { path: "/", segments: ["/"] },
  renderTree: (url) => `tree of ${url.pathname}`,
};

const pagePathOf = (request: Request): string => {
  const path = new URL(request.url).pathname.replace(/\/_\.rsc$/, "");

  return path === "" ? "/" : path;
};

const inRequest = <T>(
  request: Request,
  fn: (state: requestStore.RequestState) => Promise<T>,
  init: Partial<requestStore.RequestStateInit> = {},
): Promise<T> => {
  const state = requestStore.createRequestState({
    request,
    host,
    pagePath: pagePathOf(request),
    ...init,
  });

  return store.run(state, () => fn(state));
};

const sealFor = (
  values: unknown[],
  id: string,
  now?: number,
): Promise<string> =>
  inRequest(
    new Request("https://app.test/"),
    async () => await sealedBound.sealBound(values, id),
    now === undefined ? {} : { now },
  );

const call = async (
  id: string,
  args: unknown[],
  headers: Record<string, string> = {},
): Promise<Response> => {
  const reply = await client.encodeReply(args);

  return await inRequest(
    new Request("https://app.test/_.rsc", {
      method: "POST",
      headers: { "x-rsc-action": id, ...headers },
      body: reply,
    }),
    async () => await app.runtime.dispatchAction(ROOT),
  );
};

const envelopeOf = async (
  response: Response,
): Promise<envelope.ActionEnvelope> =>
  (await client.createFromReadableStream(
    response.body ?? new ReadableStream(),
    {
      serverConsumerManifest: {
        moduleMap: {},
        serverModuleMap: null,
        moduleLoading: null,
      },
    },
  )) as envelope.ActionEnvelope;

const callsOf = (name: string) =>
  app.calls.filter((entry) => entry.name === name);

nodeTest.describe("dispatchAction", () => {
  nodeTest.it(
    "decodes the reply, runs the handler and sends the envelope",
    async () => {
      const response = await call(app.ids.plain, ["cart"]);

      assert.assertEquals(response.status, 200);
      assert.assertEquals(response.headers.get("x-laroux-action"), "ok");
      assert.assertEquals(
        response.headers.get("cache-control"),
        "private, no-store",
      );
      assert.assertEquals(
        response.headers.get("content-type"),
        "text/x-component",
      );
      assert.assertEquals(
        response.headers.get("x-laroux-build"),
        `build-1~${ring.fingerprint}`,
      );
      assert.assertEquals(await envelopeOf(response), {
        v: 1,
        ok: true,
        data: "saved cart",
      });
    },
  );

  nodeTest.it("answers ids before reading the body", async () => {
    const unknown = await call("CCCCCCCCCCCCCCCCCCCCCC", []);

    assert.assertEquals(unknown.status, 409);
    assert.assertEquals(unknown.headers.get("x-laroux-action-unknown"), "1");
    assert.assertEquals((await call("short", [])).status, 400);

    const unbound = await call(app.ids.admin, []);

    assert.assertEquals(unbound.status, 404);
    assert.assertEquals(await unbound.text(), "NOT_FOUND");
  });

  nodeTest.it("opens a genuine seal and runs the inline function", async () => {
    const sealed = await sealFor(["item-7"], app.ids.sealed);
    const response = await call(app.ids.sealed, [sealed, "extra"]);

    assert.assertEquals((await envelopeOf(response)).ok, true);
    assert.assertEquals(callsOf("sealed").at(-1)?.args, ["item-7", "extra"]);
  });

  nodeTest.it("answers 409 for an expired seal and a retired kid", async () => {
    const expired = await sealFor(["x"], app.ids.sealed, 0);
    const response = await call(app.ids.sealed, [expired]);

    assert.assertEquals(response.status, 409);
    assert.assertEquals(response.headers.get("x-laroux-seal"), "expired");

    const retiredRing = keyring.createKeyring(
      keyring.parseKeys(`k0:${testHost.testKey(9)}`),
    );
    const retired = await seal.sealText(retiredRing, '["x"]', {
      purpose: "bound",
      id: app.ids.sealed,
      exp: 0,
    });
    const stale = await call(app.ids.sealed, [retired]);

    assert.assertEquals(stale.status, 409);
    assert.assertEquals(stale.headers.get("x-laroux-seal"), "unknown-kid");
  });

  nodeTest.it(
    "passes a marker as opaque prevState and drops $ACTION_ fields",
    async () => {
      const form = new FormData();

      form.append("$ACTION_1:0", '{"forged":true}');
      form.append("name", "ada");

      await call(app.ids.state, [{ forged: true }, form]);

      const [prev, keys] = callsOf("state").at(-1)?.args ?? [];

      assert.assertStrictEquals(prev, dispatch.OPAQUE_PREV_STATE);
      assert.assertEquals(keys, ["name"]);
    },
  );

  nodeTest.it(
    "runs pre middleware before the body and post middleware after validation",
    async () => {
      app.order.length = 0;

      const response = await call(app.ids.guarded, ["  ada  "]);

      assert.assertEquals((await envelopeOf(response)).ok, true);
      assert.assertEquals(app.order, ["pre", 'post ["ada"]']);
      assert.assertEquals(callsOf("guarded").at(-1)?.args, [
        ["ada"],
        { user: "ada", checked: true },
      ]);

      const stopped = await call(app.ids.guarded, ["x"], { "x-stop": "1" });

      assert.assertEquals(await envelopeOf(stopped), {
        v: 1,
        ok: true,
        data: "stopped",
      });
    },
  );

  nodeTest.it("applies the per-action body cap", async () => {
    const response = await call(app.ids.guarded, ["x".repeat(200)]);

    assert.assertEquals(response.status, 413);
    assert.assertEquals(
      await app.runtime.resolveBodyCap(
        new Request("https://app.test/_.rsc", {
          method: "POST",
          headers: { "x-rsc-action": app.ids.guarded },
        }),
      ),
      64,
    );
    assert.assertEquals(
      await app.runtime.resolveBodyCap(
        new Request("https://app.test/", { method: "POST" }),
      ),
      1024 * 1024,
    );
  });

  nodeTest.it("lets an onAction hook answer before decoding", async () => {
    const response = await inRequest(
      new Request("https://app.test/_.rsc", {
        method: "POST",
        headers: { "x-rsc-action": app.ids.plain },
        body: "[]",
      }),
      async () =>
        await app.runtime.dispatchAction({
          ...ROOT,
          onAction: [() => new Response("locked", { status: 423 })],
        }),
    );

    assert.assertEquals(response.status, 423);
  });

  nodeTest.it(
    "returns a tree and the invalidations of a serial action",
    async () => {
      const result = await envelopeOf(await call(app.ids.refresh, []));

      assert.assertEquals(result, {
        v: 1,
        ok: true,
        data: "refreshed",
        tree: "tree of /",
        invalidate: { tags: ["cart"], paths: [] },
      });
    },
  );

  nodeTest.it("never returns a tree for a parallel action", async () => {
    const result = await envelopeOf(await call(app.ids.parallel, []));

    assert.assertEquals(result, {
      v: 1,
      ok: true,
      data: "done",
      invalidate: { tags: [], paths: ["/"] },
    });
  });

  nodeTest.it(
    "renders a redirect's target into the same response",
    async () => {
      const response = await call(app.ids.redirect, []);

      assert.assertEquals(response.headers.get("x-laroux-action"), "redirect");
      assert.assertEquals(await envelopeOf(response), {
        v: 1,
        ok: true,
        data: null,
        tree: "tree of /done",
        redirect: "/done",
      });
    },
  );

  nodeTest.it("passes a Response through without its Set-Cookie", async () => {
    const response = await call(app.ids.raw, []);

    assert.assertEquals(response.headers.get("x-laroux-action"), "raw");
    assert.assertEquals(response.headers.get("set-cookie"), null);
    assert.assertEquals(
      response.headers.get("x-content-type-options"),
      "nosniff",
    );
    assert.assertEquals(await response.text(), "file");
  });

  nodeTest.it("sends expected errors and hides unexpected ones", async () => {
    const expected = await envelopeOf(await call(app.ids.expected, []));

    assert.assertEquals(expected, {
      v: 1,
      ok: false,
      error: { code: "CART_EMPTY", message: "the cart is empty" },
    });

    const response = await call(app.ids.unexpected, []);
    const unexpected = await envelopeOf(response);

    assert.assertEquals(response.headers.get("x-laroux-action"), "error");
    assert.assertFalse(JSON.stringify(unexpected).includes("hunter2"));
    assert.assert(
      !unexpected.ok && unexpected.error.code === "INTERNAL_SERVER_ERROR",
    );
  });

  nodeTest.it("refuses what the guard refuses", async () => {
    const guarded = await testActions.createTestApp(flight, {
      guard: (_request, kind) =>
        kind === "rsc" ? new Response("FORBIDDEN", { status: 403 }) : null,
    });
    const response = await inRequest(
      new Request("https://app.test/_.rsc", {
        method: "POST",
        headers: { "x-rsc-action": guarded.ids.plain },
        body: "[]",
      }),
      async () => await guarded.runtime.dispatchAction(ROOT),
    );

    assert.assertEquals(response.status, 403);
    assert.assertEquals(guarded.calls, []);
  });

  // AC #3 of TASK-299, through dispatch with the /guard guard.
  nodeTest.it(
    "refuses a headerless post unless the action opts in",
    async () => {
      const lines: string[] = [];
      const guarded = await testActions.createTestApp(flight, {
        guard: guard.createActionGuard(
          {},
          { build: "b1~", dev: { log: (line) => lines.push(line) } },
        ),
      });
      const post = async (id: string): Promise<Response> =>
        await inRequest(
          new Request("https://app.test/_.rsc", {
            method: "POST",
            headers: { "x-rsc-action": id },
            body: await client.encodeReply(["x"]),
          }),
          async () => await guarded.runtime.dispatchAction(ROOT),
        );

      const refused = await post(guarded.ids.plain);

      assert.assertEquals(refused.status, 403);
      assert.assertEquals(await refused.text(), "FORBIDDEN");
      assert.assertEquals(lines.length, 1);
      assert.assert(lines[0]?.includes(`action ${guarded.ids.plain} (rsc)`));
      assert.assert(lines[0]?.includes('headerless: "allow"'));
      assert.assertEquals(guarded.calls, []);

      const allowed = await post(guarded.ids.headerless);

      assert.assertEquals(allowed.status, 200);
      assert.assertEquals(guarded.calls, [{ name: "headerless", args: ["x"] }]);
      assert.assertEquals(lines.length, 1);
    },
  );
});

// AC #2: a forged plaintext bound argument fails with 400 before the
// handler runs, on each path that reaches a sealed-bound function.
nodeTest.describe("forged bound arguments", () => {
  nodeTest.it("fail on the RPC path", async () => {
    const before = callsOf("sealed").length;
    const response = await call(app.ids.sealed, ["plaintext item", "x"]);

    assert.assertEquals(response.status, 400);
    assert.assertEquals(await response.text(), "BAD_REQUEST");
    assert.assertEquals(callsOf("sealed").length, before);
  });

  nodeTest.it("fail through $h in the arguments", async () => {
    const before = callsOf("sealed").length;
    const reference = client.createServerReference(
      app.ids.sealed,
    ) as unknown as { bind(self: null, ...args: unknown[]): unknown };
    const forged = reference.bind(null, "plaintext item");
    const reply = await client.encodeReply([forged]);

    assert.assertStringIncludes(
      JSON.stringify(reply instanceof FormData ? [...reply] : reply),
      "$h",
    );

    const response = await call(app.ids.takesFn, [forged]);

    assert.assertEquals(response.status, 400);
    assert.assertEquals(callsOf("sealed").length, before);
  });

  nodeTest.it("fail through $ACTION_REF_ in a no-JS post", async () => {
    const before = callsOf("sealed").length;
    const form = new FormData();

    form.append("$ACTION_REF_1", "");
    form.append(
      "$ACTION_1:0",
      JSON.stringify({ id: app.ids.sealed, bound: "$@1" }),
    );
    form.append("$ACTION_1:1", JSON.stringify(["plaintext item"]));

    const result = await inRequest(
      new Request("https://app.test/", { method: "POST", body: form }),
      async () => await app.runtime.dispatchFormPost(ROOT),
    );

    assert.assertEquals(result.type, "response");
    assert.assertEquals(
      result.type === "response" ? result.response.status : 0,
      400,
    );
    assert.assertEquals(callsOf("sealed").length, before);
  });
});

nodeTest.describe("dispatchFormPost", () => {
  const post = async (form: FormData) =>
    await inRequest(
      new Request("https://app.test/", { method: "POST", body: form }),
      async (state) => ({
        result: await app.runtime.dispatchFormPost(ROOT),
        state,
      }),
    );

  nodeTest.it("runs the action and fills the action result", async () => {
    const form = new FormData();

    form.append(`$ACTION_ID_${app.ids.formEcho}`, "");
    form.append("name", "ada");

    const { result, state } = await post(form);

    assert.assertEquals(result, {
      type: "render",
      actionId: app.ids.formEcho,
      formState: null,
    });
    assert.assertEquals(state.actionResults.get(app.ids.formEcho), {
      data: "echoed",
    });
    assert.assertEquals(callsOf("formEcho").at(-1)?.args, [["name"]]);
  });

  nodeTest.it("answers a post of another build with the 409 page", async () => {
    const form = new FormData();

    form.append("$ACTION_ID_CCCCCCCCCCCCCCCCCCCCCC", "");

    const { result } = await post(form);
    const response = result.type === "response" ? result.response : null;

    assert.assertEquals(response?.status, 409);
    assert.assertEquals(response?.headers.get("x-laroux-action-unknown"), "1");
    assert.assertStringIncludes((await response?.text()) ?? "", 'href="/"');
  });

  nodeTest.it("answers a redirect with 303", async () => {
    const form = new FormData();

    form.append(`$ACTION_ID_${app.ids.redirect}`, "");

    const { result } = await post(form);
    const response = result.type === "response" ? result.response : null;

    assert.assertEquals(response?.status, 303);
    assert.assertEquals(response?.headers.get("location"), "/done");
  });

  nodeTest.it("opens a genuine sealed bound form", async () => {
    const sealed = await sealFor(["item-9"], app.ids.sealed);
    const form = new FormData();

    form.append("$ACTION_REF_1", "");
    form.append(
      "$ACTION_1:0",
      JSON.stringify({ id: app.ids.sealed, bound: "$@1" }),
    );
    form.append("$ACTION_1:1", JSON.stringify([sealed]));

    const { result } = await post(form);

    assert.assertEquals(result.type, "render");
    assert.assertEquals(callsOf("sealed").at(-1)?.args[0], "item-9");
  });
});

nodeTest.describe("dispatchJson", () => {
  const postJson = async (
    id: string,
    body: string,
    type = "application/json",
  ) =>
    await inRequest(
      new Request(`https://app.test/_laroux/a/${id}`, {
        method: "POST",
        headers: { "content-type": type },
        body,
      }),
      async () => await app.runtime.dispatchJson({ actionId: id }),
    );

  nodeTest.it("runs actions that accept JSON", async () => {
    const response = await postJson(app.ids.json, '{"a":1}');

    assert.assertEquals(response.status, 200);
    assert.assertEquals(await response.json(), {
      v: 1,
      ok: true,
      data: { echo: { a: 1 } },
    });
  });

  nodeTest.it("refuses other actions, types and bodies", async () => {
    assert.assertEquals((await postJson(app.ids.plain, "{}")).status, 404);
    assert.assertEquals(
      (await postJson(app.ids.json, "{}", "text/plain")).status,
      415,
    );
    assert.assertEquals((await postJson(app.ids.json, "{")).status, 400);
    assert.assertEquals(
      (await postJson("CCCCCCCCCCCCCCCCCCCCCC", "{}")).status,
      409,
    );
  });
});
