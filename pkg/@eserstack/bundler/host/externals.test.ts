// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as host from "./mod.ts";
import * as externals from "./externals.ts";
import * as config from "./config.ts";

const writeFixture = async (
  files: Readonly<Record<string, string>>,
): Promise<string> => {
  const root = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), "bundler-host-ext-")),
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

const pkg = (name: string, extra: Record<string, unknown> = {}) => ({
  [`node_modules/${name}/package.json`]: JSON.stringify({
    name,
    type: "module",
    exports: "./index.js",
    ...extra,
  }),
  [`node_modules/${name}/index.js`]: `export const value = ${JSON.stringify(name)};\n`,
});

const serverHost = (root: string, serverExternalPackages: readonly string[]) =>
  host.createHost({
    root,
    environments: {
      ssr: {
        consumer: "server",
        input: { entry: "./entry.js" },
        output: { dir: "out", entryFileNames: "[name].js" },
        serverExternalPackages,
      },
    },
  });

nodeTest.describe("serverExternalPackages", () => {
  nodeTest.it("fails for a package that peer-depends on react", async () => {
    const root = await writeFixture({
      ...pkg("ui-kit", { peerDependencies: { react: "^19.0.0" } }),
      "entry.js": 'export { value } from "ui-kit";\n',
    });

    await assert.assertRejects(
      () => serverHost(root, ["ui-kit"]).build(),
      host.HostConfigError,
      'serverExternalPackages lists "ui-kit", whose peerDependencies include react',
    );

    await fs.rm(root, { recursive: true, force: true });
  });

  nodeTest.it("fails for a package that depends on react", async () => {
    const root = await writeFixture({
      ...pkg("@scope/widgets", { dependencies: { react: "^19.0.0" } }),
      "entry.js": 'export { value } from "@scope/widgets";\n',
    });

    await assert.assertRejects(
      () => serverHost(root, ["@scope/widgets"]).build(),
      host.HostConfigError,
      "whose dependencies include react",
    );

    await fs.rm(root, { recursive: true, force: true });
  });

  nodeTest.it("fails for a package that is not installed", async () => {
    const root = await writeFixture({ "entry.js": "export const a = 1;\n" });

    await assert.assertRejects(
      () => serverHost(root, ["absent-pkg"]).build(),
      host.HostConfigError,
      'serverExternalPackages lists "absent-pkg", which is not installed',
    );

    await fs.rm(root, { recursive: true, force: true });
  });

  nodeTest.it("leaves a listed package without react external", async () => {
    const root = await writeFixture({
      ...pkg("db-driver"),
      ...pkg("bundled-lib"),
      "entry.js":
        'import { value as driver } from "db-driver";\nimport { value as lib } from "bundled-lib";\nexport const out = [driver, lib];\n',
    });

    await serverHost(root, ["db-driver"]).build();
    const code = await fs.readFile(path.join(root, "out/entry.js"), "utf8");
    assert.assertMatch(code, /from "db-driver"/);
    assert.assertFalse(code.includes('from "bundled-lib"'));

    await fs.rm(root, { recursive: true, force: true });
  });

  nodeTest.it("is refused on a client environment", () => {
    assert.assertThrows(
      () =>
        config.resolveEnvironment("client", {
          consumer: "client",
          input: "./a.js",
          output: { dir: "out" },
          serverExternalPackages: ["db-driver"],
        }),
      host.HostConfigError,
      'environment "client" is a client environment and lists serverExternalPackages',
    );
  });
});

nodeTest.describe("isExternalFor", () => {
  const server = config.resolveEnvironment("ssr", {
    consumer: "server",
    input: "./a.js",
    output: { dir: "out" },
    serverExternalPackages: ["db-driver"],
    external: [/^virtual-ext:/u, "always-out"],
  });
  const listed = config.resolveEnvironment("rsc", {
    consumer: "server",
    input: "./a.js",
    output: { dir: "out" },
    noExternal: ["bundle-me", /^@inline\//u],
  });
  const client = config.resolveEnvironment("client", {
    consumer: "client",
    input: "./a.js",
    output: { dir: "out" },
    external: ["always-out"],
  });

  nodeTest.it("decides bare imports by the environment's rules", () => {
    const cases: readonly (readonly [
      host.ResolvedEnvironment,
      string,
      boolean,
    ])[] = [
      [server, "db-driver", true],
      [server, "db-driver/sub/path", true],
      [server, "other-lib", false],
      [server, "always-out", true],
      [server, "./local.js", false],
      [server, "/abs/file.js", false],
      [server, "\0virtual", false],
      [server, "node:fs", false],
      [listed, "bundle-me", false],
      [listed, "@inline/thing", false],
      [listed, "left-out", true],
      [client, "db-driver", false],
      [client, "always-out", true],
    ];

    for (const [environment, specifier, expected] of cases) {
      assert.assertEquals(
        host.isExternalFor(environment, specifier, false),
        expected,
        `${environment.name}: ${specifier}`,
      );
    }

    assert.assertFalse(host.isExternalFor(server, "db-driver", true));
  });

  nodeTest.it("names the package of a specifier", () => {
    assert.assertEquals(
      externals.packageNameOf("@scope/name/sub"),
      "@scope/name",
    );
    assert.assertEquals(externals.packageNameOf("name/sub"), "name");
    assert.assertEquals(externals.packageNameOf("name"), "name");
  });
});
