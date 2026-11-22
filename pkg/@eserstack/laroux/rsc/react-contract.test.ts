// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The React contract suite (doc-3 section 21): what the runtime relies on in
 * React's Flight and Fizz builds. It runs on every react or Flight patch;
 * a failure here means the wire or a decoder changed, and the runtime has to
 * follow before the new version ships.
 */

// The Flight loader must register its resolve hook before React loads.
import * as flightLoader from "./testdata/flight.ts";
import * as nodeTest from "node:test";
import { runtime } from "@eserstack/standards/cross-runtime";
import * as assert from "@eserstack/test-kit/assert";
import * as dispatch from "./dispatch.ts";
import * as requestStore from "./request-store.ts";
import * as startup from "./startup.ts";
import * as testActions from "./testdata/actions.ts";
import * as testHost from "./testdata/host.ts";

let flight!: Awaited<ReturnType<typeof flightLoader.loadFlightServer>>;
let client!: flightLoader.FlightClient;
let React!: flightLoader.ReactModule;
let fizz!: ReturnType<typeof flightLoader.createFizzRenderer>;
let app!: testActions.TestApp;
let uninstall = (): void => {};
const store = requestStore.registerRequestStore("rsc");

nodeTest.before(async () => {
  flight = await flightLoader.loadFlightServer();
  client = await flightLoader.loadFlightClient();
  React = await flightLoader.loadReact();
  fizz = flightLoader.createFizzRenderer();
  app = await testActions.createTestApp(flight);
  uninstall = flightLoader.installRequire(
    app.runtime.require,
    app.runtime.loadChunk,
  );
});

nodeTest.after(async () => {
  await fizz.close();
  uninstall();
  Reflect.deleteProperty(globalThis, requestStore.requestStoreKey("rsc"));
});

const host = testHost.createTestHost(null);
const ROOT: dispatch.DispatchContext = {
  route: { path: "/", segments: ["/"] },
};

const inRequest = <T>(request: Request, fn: () => Promise<T>): Promise<T> =>
  store.run(requestStore.createRequestState({ request, host }), fn);

const textOf = (reply: string | FormData): string =>
  typeof reply === "string"
    ? reply
    : [...reply].map(([key, value]) => `${key}=${String(value)}`).join("\n");

const decode = async (value: unknown): Promise<unknown> => {
  const reply = await client.encodeReply(value);

  return await inRequest(
    new Request("https://app.test/"),
    async () =>
      await flight.decodeReply(reply, app.runtime.serverManifest, {
        arraySizeLimit: 1_000_000,
      }),
  );
};

nodeTest.describe("encodeReply and decodeReply", () => {
  const CASES: readonly (readonly [string, unknown, string])[] = [
    ["a string that starts with $", "$id", '"$$id"'],
    ["a date", new Date(0), "$D1970-01-01T00:00:00.000Z"],
    ["a bigint", 12n, "$n12"],
    ["undefined", undefined, "$undefined"],
    ["infinity", Number.POSITIVE_INFINITY, "$Infinity"],
    ["-infinity", Number.NEGATIVE_INFINITY, "$-Infinity"],
    ["NaN", Number.NaN, "$NaN"],
    ["-0", -0, "$-0"],
    ["a map", new Map([["k", 1]]), "$Q"],
    ["a set", new Set(["s"]), "$W"],
    ["a promise", Promise.resolve("later"), "$@"],
  ];

  for (const [label, value, tag] of CASES) {
    nodeTest.it(
      `keeps the ${tag} tag for ${label} and round-trips it`,
      async () => {
        const reply = await client.encodeReply([value]);

        assert.assertStringIncludes(textOf(reply), tag);

        const [decoded] = (await decode([value])) as unknown[];
        const expected = value instanceof Promise ? await value : value;

        assert.assertEquals(
          decoded instanceof Promise ? await decoded : decoded,
          expected,
        );
      },
    );
  }

  nodeTest.it(
    "sends FormData and Blobs as parts with the $K and $B tags",
    async () => {
      const form = new FormData();

      form.append("name", "ada");

      const formReply = await client.encodeReply([form]);
      const blobReply = await client.encodeReply([new Blob(["x"])]);

      assert.assert(formReply instanceof FormData);
      assert.assertStringIncludes(textOf(formReply), "$K");
      assert.assertStringIncludes(textOf(blobReply), "$B");

      const [decoded] = (await decode([form])) as FormData[];

      assert.assertEquals(decoded?.get("name"), "ada");
    },
  );

  nodeTest.it("rejects a reference to an unknown server function", async () => {
    const reference = client.createServerReference("CCCCCCCCCCCCCCCCCCCCCC");
    const reply = await client.encodeReply([reference]);

    assert.assertStringIncludes(textOf(reply), "$h");
    await assert.assertRejects(() =>
      inRequest(
        new Request("https://app.test/"),
        async () => await flight.decodeReply(reply, app.runtime.serverManifest),
      ),
    );
  });
});

nodeTest.describe("temporary references", () => {
  nodeTest.it(
    "send an unserializable value as $T and return the same object",
    async () => {
      const value = { handler: () => "client only" };
      const clientSet = client.createTemporaryReferenceSet();
      const reply = await client.encodeReply([value], {
        temporaryReferences: clientSet,
      });

      assert.assertStringIncludes(textOf(reply), "$T");

      const serverSet = flight.createTemporaryReferenceSet();
      const [decoded] = (await flight.decodeReply(
        reply,
        app.runtime.serverManifest,
        {
          temporaryReferences: serverSet,
        },
      )) as unknown[];
      const stream = flight.renderToReadableStream(
        { back: decoded },
        {},
        {
          temporaryReferences: serverSet,
        },
      );
      const result = (await client.createFromReadableStream(stream, {
        serverConsumerManifest: {
          moduleMap: {},
          serverModuleMap: null,
          moduleLoading: null,
        },
        temporaryReferences: clientSet,
      })) as { back: unknown };

      assert.assertStrictEquals(result.back, value);
    },
  );
});

nodeTest.describe("the bind call in React's decoder", () => {
  nodeTest.it(
    "binds client-sent arguments onto the wrapped function",
    async () => {
      const before = app.calls.length;
      const reference = client.createServerReference(
        app.ids.plain,
      ) as unknown as {
        bind(self: null, ...args: unknown[]): unknown;
      };
      const bound = reference.bind(null, "sent by the client");
      const reply = await client.encodeReply([bound]);
      const response = await inRequest(
        new Request("https://app.test/_.rsc", {
          method: "POST",
          headers: { "x-rsc-action": app.ids.takesFn },
          body: reply,
        }),
        async () => await app.runtime.dispatchAction(ROOT),
      );

      assert.assertEquals(response.status, 200);
      assert.assertEquals(app.calls.slice(before), [
        { name: "takesFn", args: [] },
        { name: "plain", args: ["sent by the client"] },
      ]);
    },
  );
});

const hiddenFields = (html: string): FormData => {
  const form = new FormData();
  const unescape = (text: string): string =>
    text
      .replaceAll("&quot;", '"')
      .replaceAll("&#x27;", "'")
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&amp;", "&");

  for (const match of html.matchAll(
    /<input type="hidden" name="([^"]*)"(?: value="([^"]*)")?/g,
  )) {
    form.append(unescape(match[1] ?? ""), unescape(match[2] ?? ""));
  }

  return form;
};

nodeTest.describe("Fizz form fields, decodeAction and decodeFormState", () => {
  nodeTest.it(
    "writes $ACTION_ID_ for a server function form and decodeAction runs it",
    async () => {
      const html = await fizz.render({
        kind: "action-id",
        id: app.ids.formEcho,
      });

      assert.assertStringIncludes(
        html,
        `name="$ACTION_ID_${app.ids.formEcho}"`,
      );

      const form = hiddenFields(html);

      form.append("name", "ada");

      const result = await inRequest(
        new Request("https://app.test/", { method: "POST", body: form }),
        async () => await app.runtime.dispatchFormPost(ROOT),
      );

      assert.assertEquals(result.type, "render");
      assert.assertEquals(app.calls.at(-1), {
        name: "formEcho",
        args: [["name"]],
      });
    },
  );

  nodeTest.it(
    "writes plaintext prevState for useActionState, which the wrapper replaces",
    async () => {
      const html = await fizz.render({
        kind: "action-state",
        id: app.ids.state,
      });
      const form = hiddenFields(html);
      const keys = [...form.keys()];

      assert.assert(keys.some((key) => key.startsWith("$ACTION_REF_")));
      assert.assert(keys.includes("$ACTION_KEY"));
      // L-S2: Fizz binds the initial state as a plaintext field.
      assert.assertStringIncludes(textOf(form), "forged");

      const result = await inRequest(
        new Request("https://app.test/counter", { method: "POST", body: form }),
        async () =>
          await app.runtime.dispatchFormPost({
            route: { path: "/counter", segments: ["/"] },
          }),
      );
      const [prev, formKeys] = app.calls.at(-1)?.args ?? [];

      assert.assertStrictEquals(prev, dispatch.OPAQUE_PREV_STATE);
      assert.assertFalse(
        (formKeys as string[]).some((key) => key.startsWith("$ACTION_")),
      );
      assert.assert(result.type === "render");

      const formState = result.type === "render" ? result.formState : null;

      assert.assert(Array.isArray(formState));
      assert.assertEquals((formState as unknown[])[0], { count: 1 });
      assert.assertEquals((formState as unknown[])[2], app.ids.state);
    },
  );
});

nodeTest.describe("the startup same-version check", () => {
  nodeTest.it(
    "passes for the installed react, react-dom and Flight runtime",
    async () => {
      const versions = {
        react: React.version,
        reactDom: await flightLoader.reactDomVersion(),
        flight: await startup.readFlightVersion(
          async (url) => await runtime.fs.readTextFile(url.pathname),
        ),
      };

      startup.assertReactVersions(versions);
      assert.assertEquals(versions.react, versions.flight);
    },
  );
});
