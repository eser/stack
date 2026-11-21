// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as config from "./config.ts";
import * as errors from "./errors.ts";
import * as plugins from "./plugins.ts";

nodeTest.describe("mergeDeep", () => {
  nodeTest.it(
    "merges objects, concatenates arrays and replaces the rest",
    () => {
      const base: Record<string, unknown> = {
        a: { b: 1, c: [1] },
        d: "keep",
        e: 1,
      };

      assert.assertEquals(
        config.mergeDeep(base, {
          a: { c: [2], f: true },
          e: 2,
          g: "new",
          d: undefined,
        }),
        { a: { b: 1, c: [1, 2], f: true }, d: "keep", e: 2, g: "new" },
      );
      assert.assertEquals(base, { a: { b: 1, c: [1] }, d: "keep", e: 1 });
    },
  );

  nodeTest.it("replaces non-plain objects instead of merging into them", () => {
    const pattern = /x/u;

    assert.assertStrictEquals(
      config.mergeDeep({ p: /y/u }, { p: pattern }).p,
      pattern,
    );
  });
});

nodeTest.describe("applyConfigPatch", () => {
  nodeTest.it("merges into known environments and adds new ones", () => {
    const patched = config.applyConfigPatch(
      {
        environments: {
          app: {
            consumer: "server",
            input: "./a.js",
            output: { dir: "out" },
            define: { A: "1" },
          },
        },
      },
      {
        mode: "test",
        environments: {
          app: { define: { B: "2" } },
          extra: {
            consumer: "client",
            input: "./b.js",
            output: { dir: "out2" },
          },
        },
      },
    );

    assert.assertEquals(patched.mode, "test");
    assert.assertEquals(patched.environments["app"]?.define, {
      A: "1",
      B: "2",
    });
    assert.assertEquals(patched.environments["extra"]?.consumer, "client");
  });
});

nodeTest.describe("resolveEnvironment", () => {
  nodeTest.it("fills in the defaults", () => {
    const server = config.resolveEnvironment("ssr", {
      consumer: "server",
      input: "./a.js",
      output: { dir: "out" },
    });
    const client = config.resolveEnvironment("client", {
      consumer: "client",
      input: "./a.js",
      output: { dir: "out" },
    });

    assert.assertEquals(server.platform, "node");
    assert.assertEquals(server.noExternal, true);
    assert.assertEquals(server.write, true);
    assert.assertEquals(client.platform, "browser");
  });

  nodeTest.it("refuses what cannot be defaulted", () => {
    assert.assertThrows(
      () =>
        config.resolveEnvironment("bad", {
          consumer: "edge" as "server",
          input: "./a.js",
          output: { dir: "out" },
        }),
      errors.HostConfigError,
      'environment "bad": consumer is "edge"',
    );
    assert.assertThrows(
      () =>
        config.resolveEnvironment("bad", {
          consumer: "client",
          input: "./a.js",
          output: { dir: "out" },
          noExternal: ["x"],
        }),
      errors.HostConfigError,
      "is a client environment and sets noExternal",
    );
  });
});

nodeTest.describe("sortPlugins", () => {
  nodeTest.it(
    "orders pre, then unmarked, then post, keeping the given order inside each",
    () => {
      const names = plugins
        .sortPlugins([
          { name: "post-1", enforce: "post" },
          { name: "plain-1" },
          { name: "pre-1", enforce: "pre" },
          { name: "plain-2" },
          { name: "pre-2", enforce: "pre" },
        ])
        .map((plugin) => plugin.name);

      assert.assertEquals(names, [
        "pre-1",
        "pre-2",
        "plain-1",
        "plain-2",
        "post-1",
      ]);
    },
  );
});
