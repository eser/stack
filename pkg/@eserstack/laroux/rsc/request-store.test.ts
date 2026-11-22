// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as errors from "./errors.ts";
import * as requestStore from "./request-store.ts";
import * as testHost from "./testdata/host.ts";

const unregister = (): void => {
  for (const environment of ["rsc", "ssr"] as const) {
    Reflect.deleteProperty(
      globalThis,
      requestStore.requestStoreKey(environment),
    );
  }
};

const stateFor = (path: string): requestStore.RequestState =>
  requestStore.createRequestState({
    request: new Request(`https://app.test${path}`),
    host: testHost.createTestHost(null),
  });

nodeTest.describe("registerRequestStore", () => {
  nodeTest.afterEach(unregister);

  nodeTest.it("refuses a second store in the same environment", () => {
    requestStore.registerRequestStore("rsc");

    assert.assertThrows(
      () => requestStore.registerRequestStore("rsc"),
      errors.StartupError,
      "registered twice",
    );
  });

  nodeTest.it("registers one store each for rsc and ssr", () => {
    const rsc = requestStore.registerRequestStore("rsc");
    const ssr = requestStore.registerRequestStore("ssr");

    assert.assertStrictEquals(requestStore.requestStoreOf("rsc"), rsc);
    assert.assertStrictEquals(requestStore.requestStoreOf("ssr"), ssr);
    assert.assertNotStrictEquals(rsc, ssr);
  });

  nodeTest.it("gives concurrent requests their own state", async () => {
    const store = requestStore.registerRequestStore("rsc");
    const paths = Array.from({ length: 50 }, (_, index) => `/p/${index}`);
    const seen = await Promise.all(
      paths.map((path, index) =>
        store.run(stateFor(path), async () => {
          await new Promise((resolve) => setTimeout(resolve, (index * 7) % 20));

          return requestStore.currentRequest("rsc").url.pathname;
        }),
      ),
    );

    assert.assertEquals(seen, paths);
  });

  nodeTest.it("throws outside a request", () => {
    requestStore.registerRequestStore("rsc");

    assert.assertThrows(
      () => requestStore.currentRequest("rsc"),
      Error,
      "no request is running",
    );
  });
});

nodeTest.describe("recordEffect", () => {
  nodeTest.it("refreshes a serial action and lists invalidations", () => {
    const state = stateFor("/cart");

    requestStore.recordEffect(state, {
      kind: "invalidate",
      tags: ["cart"],
      paths: ["/cart"],
    });

    assert.assert(state.effects.refresh);
    assert.assertEquals([...state.effects.invalidateTags], ["cart"]);
  });

  nodeTest.it(
    "turns a parallel refresh into an invalidation in production",
    () => {
      const state = stateFor("/cart");

      state.parallel = true;
      requestStore.recordEffect(state, { kind: "refresh" });
      requestStore.recordEffect(state, { kind: "cookie" });

      assert.assertFalse(state.effects.refresh);
      assert.assertEquals([...state.effects.invalidatePaths], ["/cart"]);
    },
  );

  nodeTest.it("throws for a parallel effect in dev", () => {
    const state = requestStore.createRequestState({
      request: new Request("https://app.test/cart"),
      host: testHost.createTestHost(null),
      dev: true,
    });

    state.parallel = true;
    assert.assertThrows(
      () => requestStore.recordEffect(state, { kind: "refresh" }),
      Error,
      "parallel action",
    );
  });
});
