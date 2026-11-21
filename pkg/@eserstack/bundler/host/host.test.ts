// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as url from "node:url";
import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as host from "./mod.ts";

/** Writes `files` under a fresh temp directory and returns its path. */
const writeFixture = async (
  files: Readonly<Record<string, string>>,
): Promise<string> => {
  // rolldown names modules by their real path, and the temp dir may sit
  // behind a symlink (/var on macOS).
  const root = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), "bundler-host-")),
  );
  await Promise.all(
    Object.entries(files).map(async ([name, content]) => {
      const file = path.join(root, name);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, content);
    }),
  );

  return root;
};

const importOutput = async (
  dir: string,
  file: string,
): Promise<Record<string, unknown>> =>
  (await import(url.pathToFileURL(path.join(dir, file)).href)) as Record<
    string,
    unknown
  >;

const exists = async (target: string): Promise<boolean> => {
  try {
    await fs.stat(target);

    return true;
  } catch {
    return false;
  }
};

// A package that answers differently per resolve condition, a plain package,
// a shim that `inject` supplies as a global, and one entry per environment:
// a scan pass, a client, a server graph with its own condition, and an ssr
// graph on the default conditions.
const FOUR_ENVIRONMENTS = {
  "node_modules/dual/package.json": JSON.stringify({
    name: "dual",
    type: "module",
    exports: {
      ".": {
        "edge-server": "./server.js",
        browser: "./browser.js",
        default: "./default.js",
      },
    },
  }),
  "node_modules/dual/server.js": 'export const flavor = "server";\n',
  "node_modules/dual/browser.js": 'export const flavor = "browser";\n',
  "node_modules/dual/default.js": 'export const flavor = "default";\n',
  "node_modules/plain-lib/package.json": JSON.stringify({
    name: "plain-lib",
    type: "module",
    exports: "./index.js",
  }),
  "node_modules/plain-lib/index.js": 'export const lib = "plain";\n',
  "shim.js": 'export const hostRequire = (id) => "supplied:" + id;\n',
  "src/marked.js": '// @marked\nexport const marked = "marked";\n',
  "src/scan.js":
    'import { marked } from "./marked.js";\nimport { flavor } from "dual";\nexport const out = [marked, flavor];\n',
  "src/widget.js": 'export const widget = "widget";\n',
  "src/client.js":
    'import { flavor } from "dual";\nexport const out = [flavor, __BUILD_FLAG__];\nexport const load = () => import("./widget.js");\n',
  "src/server.js":
    'import { flavor } from "dual";\nimport { lib } from "plain-lib";\nexport const out = [flavor, lib, __host_require__("x"), __BUILD_FLAG__];\n',
  "src/ssr.js":
    'import { flavor } from "dual";\nexport const out = [flavor, __BUILD_FLAG__];\n',
};

nodeTest.describe("createHost", () => {
  nodeTest.it(
    "builds four environments in the order buildApp gives",
    async () => {
      const root = await writeFixture(FOUR_ENVIRONMENTS);
      const shim = path.join(root, "shim.js");
      const transformedIn: Record<string, string[]> = {};
      const hookOrder: string[] = [];
      const clientOnlySaw: string[] = [];
      let resolvedEnvironments: readonly string[] = [];
      let markedAfterScan: unknown;

      const main: host.HostPlugin = {
        name: "test:main",
        configEnvironment: (name) => ({
          define: { __BUILD_FLAG__: JSON.stringify(`flag-${name}`) },
        }),
        configResolved: (config) => {
          resolvedEnvironments = [...config.environments.keys()];
        },
        buildStart() {
          hookOrder.push(`normal:${this.environment.name}`);
        },
        transform(_code, id) {
          const list = (transformedIn[this.environment.name] ??= []);
          list.push(path.basename(id));

          return null;
        },
        buildApp: async (builder) => {
          await builder.build("scan", { write: false });
          builder.shared.set(
            "marked",
            [...builder.manifest("scan").modules.keys()]
              .filter((id) => id.endsWith("marked.js"))
              .map((id) => path.relative(root, id)),
          );
          markedAfterScan = builder.shared.get("marked");
          await builder.build("client");
          await builder.build("rsc");
          await builder.build("ssr");
        },
      };
      const late: host.HostPlugin = {
        name: "test:post",
        enforce: "post",
        buildStart() {
          hookOrder.push(`post:${this.environment.name}`);
        },
      };
      const early: host.HostPlugin = {
        name: "test:pre",
        enforce: "pre",
        buildStart() {
          hookOrder.push(`pre:${this.environment.name}`);
        },
      };
      const clientOnly: host.HostPlugin = {
        name: "test:client-only",
        applyToEnvironment: (environment) => environment.consumer === "client",
        buildStart() {
          clientOnlySaw.push(this.environment.name);
        },
      };

      const app = host.createHost({
        root,
        plugins: [late, main, clientOnly, early],
        environments: {
          scan: {
            consumer: "server",
            input: { scan: "./src/scan.js" },
            output: { dir: "dist/scan" },
            conditions: ["edge-server", "import", "default"],
          },
          client: {
            consumer: "client",
            input: { client: "./src/client.js" },
            output: { dir: "dist/client", entryFileNames: "[name].js" },
          },
          rsc: {
            consumer: "server",
            input: { index: "./src/server.js" },
            output: { dir: "dist/rsc", entryFileNames: "[name].js" },
            conditions: ["edge-server", "import", "default"],
            define: { __host_require__: "__test_host_require__" },
            inject: { __test_host_require__: [shim, "hostRequire"] },
          },
          ssr: {
            consumer: "server",
            input: { entry: "./src/ssr.js" },
            output: { dir: "dist/ssr", entryFileNames: "[name].js" },
          },
        },
      });

      const result = await app.build();

      assert.assertEquals(
        [...result.environments.keys()],
        ["scan", "client", "rsc", "ssr"],
      );
      assert.assertEquals(resolvedEnvironments, [
        "scan",
        "client",
        "rsc",
        "ssr",
      ]);
      assert.assertEquals(markedAfterScan, [path.join("src", "marked.js")]);
      assert.assertFalse(result.environments.get("scan")?.written);
      assert.assertFalse(await exists(path.join(root, "dist/scan")));

      const client = await importOutput(
        path.join(root, "dist/client"),
        "client.js",
      );
      assert.assertEquals(client["out"], ["browser", "flag-client"]);
      const rsc = await importOutput(path.join(root, "dist/rsc"), "index.js");
      assert.assertEquals(rsc["out"], [
        "server",
        "plain",
        "supplied:x",
        "flag-rsc",
      ]);
      const ssr = await importOutput(path.join(root, "dist/ssr"), "entry.js");
      assert.assertEquals(ssr["out"], ["default", "flag-ssr"]);

      // noExternal defaults to true: the server output holds plain-lib itself.
      const rscCode = await fs.readFile(
        path.join(root, "dist/rsc/index.js"),
        "utf8",
      );
      assert.assertFalse(rscCode.includes('from "plain-lib"'));

      for (const name of ["scan", "client", "rsc", "ssr"]) {
        assert.assertArrayIncludes(transformedIn[name] ?? [], [
          name === "scan"
            ? "scan.js"
            : name === "client"
              ? "client.js"
              : name === "rsc"
                ? "server.js"
                : "ssr.js",
        ]);
        const index = hookOrder.indexOf(`normal:${name}`);
        assert.assertEquals(hookOrder.slice(index - 1, index + 2), [
          `pre:${name}`,
          `normal:${name}`,
          `post:${name}`,
        ]);
      }

      assert.assertEquals(clientOnlySaw, ["client"]);

      const manifest = result.environments.get("client")?.manifest;
      assert.assertExists(manifest);
      assert.assertEquals(manifest.entries.get("client"), "client.js");
      const widget = path.join(root, "src/widget.js");
      const widgetFiles = manifest.byModuleId.get(widget) ?? [];
      assert.assertEquals(widgetFiles.length, 1);
      const widgetChunk = manifest.chunks.get(widgetFiles[0] ?? "");
      assert.assertEquals(widgetChunk?.isDynamicEntry, true);
      assert.assertEquals(widgetChunk?.facadeModuleId, widget);
      assert.assertEquals(
        manifest.modules.get(path.join(root, "src/client.js"))
          ?.dynamicallyImportedIds,
        [widget],
      );
      assert.assertEquals(
        manifest.chunks.get("client.js")?.dynamicImports,
        widgetFiles.slice(0, 1),
      );

      await fs.rm(root, { recursive: true, force: true });
    },
  );

  nodeTest.it(
    "builds every environment in declaration order without buildApp",
    async () => {
      const root = await writeFixture({
        "a.js": "export const a = 1;\n",
        "b.js": "export const b = 2;\n",
      });

      const result = await host
        .createHost({
          root,
          environments: {
            first: {
              consumer: "server",
              input: "./a.js",
              output: { dir: "out/first" },
            },
            second: {
              consumer: "client",
              input: "./b.js",
              output: { dir: "out/second" },
            },
          },
        })
        .build();

      assert.assertEquals([...result.environments.keys()], ["first", "second"]);
      assert.assert(await exists(path.join(root, "out/first")));
      assert.assert(await exists(path.join(root, "out/second")));

      await fs.rm(root, { recursive: true, force: true });
    },
  );

  nodeTest.it(
    "merges config hook patches before environments resolve",
    async () => {
      const root = await writeFixture({
        "a.js": "export const flag = __FLAG__;\n",
      });

      const result = await host
        .createHost({
          root,
          mode: "staging",
          plugins: [
            {
              name: "test:config",
              config: (_config, env) => ({
                environments: {
                  app: { define: { __FLAG__: JSON.stringify(env.mode) } },
                },
              }),
            },
          ],
          environments: {
            app: {
              consumer: "server",
              input: { a: "./a.js" },
              output: { dir: "out", entryFileNames: "[name].js" },
            },
          },
        })
        .build();

      assert.assertEquals(result.environments.get("app")?.written, true);
      const built = await importOutput(path.join(root, "out"), "a.js");
      assert.assertEquals(built["flag"], "staging");

      await fs.rm(root, { recursive: true, force: true });
    },
  );

  nodeTest.it("refuses to build an environment it does not have", async () => {
    const root = await writeFixture({ "a.js": "export const a = 1;\n" });

    await assert.assertRejects(
      () =>
        host
          .createHost({
            root,
            plugins: [
              {
                name: "test:missing",
                buildApp: async (builder) => {
                  await builder.build("nowhere");
                },
              },
            ],
            environments: {
              app: {
                consumer: "server",
                input: "./a.js",
                output: { dir: "out" },
              },
            },
          })
          .build(),
      host.HostConfigError,
      'no environment "nowhere"; the host has "app"',
    );

    await fs.rm(root, { recursive: true, force: true });
  });

  nodeTest.it(
    "refuses a manifest of an environment not built yet",
    async () => {
      const root = await writeFixture({ "a.js": "export const a = 1;\n" });

      await assert.assertRejects(
        () =>
          host
            .createHost({
              root,
              plugins: [
                {
                  name: "test:early-manifest",
                  buildApp: (builder) => {
                    builder.manifest("app");
                  },
                },
              ],
              environments: {
                app: {
                  consumer: "server",
                  input: "./a.js",
                  output: { dir: "out" },
                },
              },
            })
            .build(),
        host.HostConfigError,
        "has not been built yet",
      );

      await fs.rm(root, { recursive: true, force: true });
    },
  );
});
