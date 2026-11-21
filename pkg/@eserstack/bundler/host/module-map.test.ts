// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as url from "node:url";
import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as host from "./mod.ts";

const LOADS = "__bundlerHostWidgetLoads";

const buildClient = async (): Promise<{
  readonly root: string;
  readonly manifest: host.EnvironmentManifest;
}> => {
  const root = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), "bundler-host-map-")),
  );
  await fs.writeFile(
    path.join(root, "main.js"),
    'export const load = () => import("./widget.js");\n',
  );
  await fs.writeFile(
    path.join(root, "shared.js"),
    'export const shared = "shared";\n',
  );
  await fs.writeFile(
    path.join(root, "widget.js"),
    `import { shared } from "./shared.js";\nglobalThis.${LOADS} = (globalThis.${LOADS} ?? 0) + 1;\nexport const widget = { shared };\n`,
  );
  await fs.writeFile(
    path.join(root, "other.js"),
    'import { shared } from "./shared.js";\nexport const other = shared;\n',
  );

  const result = await host
    .createHost({
      root,
      environments: {
        client: {
          consumer: "client",
          input: { main: "./main.js", other: "./other.js" },
          output: { dir: "out", entryFileNames: "[name].js" },
        },
      },
    })
    .build();
  const manifest = result.environments.get("client")?.manifest;
  assert.assertExists(manifest);

  return { root, manifest };
};

nodeTest.describe("resolveModuleMap", () => {
  nodeTest.it(
    "resolves an alias to its target's chunk, which loads once",
    async () => {
      const { root, manifest } = await buildClient();
      const widget = path.join(root, "widget.js");

      const map = host.resolveModuleMap(manifest, [
        { id: "widget-ref", module: widget },
        { id: "widget-ref~d", target: "widget-ref" },
      ]);
      const target = map.get("widget-ref");
      const alias = map.get("widget-ref~d");
      assert.assertExists(target);
      assert.assertExists(alias);

      assert.assertEquals(alias, {
        id: "widget-ref~d",
        module: widget,
        file: target.file,
        chunks: target.chunks,
        target: "widget-ref",
      });
      assert.assertEquals(
        manifest.chunks.get(target.file)?.facadeModuleId,
        widget,
      );
      // The shared module sits in its own chunk, which the widget chunk imports.
      assert.assertEquals(target.chunks.length, 2);
      assert.assertEquals(target.chunks[0], target.file);

      // No chunk holds the widget module twice, so there is nothing to load twice.
      const holders = [...manifest.chunks.values()].filter((chunk) =>
        chunk.moduleIds.includes(widget),
      );
      assert.assertEquals(holders.length, 1);

      const dir = path.join(root, "out");
      const loaded = globalThis as Record<string, unknown>;
      delete loaded[LOADS];
      const viaTarget: unknown = await import(
        url.pathToFileURL(path.join(dir, target.file)).href
      );
      const viaAlias: unknown = await import(
        url.pathToFileURL(path.join(dir, alias.file)).href
      );
      assert.assertStrictEquals(viaAlias, viaTarget);
      assert.assertEquals(loaded[LOADS], 1);
      delete loaded[LOADS];

      await fs.rm(root, { recursive: true, force: true });
    },
  );

  nodeTest.it("refuses entries the build cannot back", async () => {
    const { root, manifest } = await buildClient();
    const widget = path.join(root, "widget.js");

    assert.assertThrows(
      () =>
        host.resolveModuleMap(manifest, [
          { id: "ghost", module: path.join(root, "missing.js") },
        ]),
      host.ModuleMapError,
      'module map entry "ghost" names module',
    );
    assert.assertThrows(
      () =>
        host.resolveModuleMap(manifest, [
          { id: "orphan~d", target: "nowhere" },
        ]),
      host.ModuleMapError,
      'alias "orphan~d" stands for "nowhere"',
    );
    assert.assertThrows(
      () =>
        host.resolveModuleMap(manifest, [
          { id: "w", module: widget },
          { id: "w~d", target: "w" },
          { id: "w~d~d", target: "w~d" },
        ]),
      host.ModuleMapError,
      'alias "w~d~d" stands for "w~d"',
    );
    assert.assertThrows(
      () =>
        host.resolveModuleMap(manifest, [
          { id: "w", module: widget },
          { id: "w", target: "w" },
        ]),
      host.ModuleMapError,
      'module map entry "w" is listed twice',
    );

    await fs.rm(root, { recursive: true, force: true });
  });
});
