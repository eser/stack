// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as rolldownUtils from "rolldown/utils";
import * as transforms from "./mod.ts";

const IDS = { salt: "app", root: "/app" } as const;

const moduleOf = (path: string, code: string): transforms.SourceModule => {
  const lowered = rolldownUtils.transformSync(path, code, {
    jsx: { runtime: "automatic" },
  }).code;
  const program = rolldownUtils.parseSync(
    path.replace(/\.[cm]?tsx?$/, ".js"),
    lowered,
  ).program as unknown as transforms.Program;

  return { code: lowered, program, path };
};

/** Resolves ./heavy.tsx and ui-kit as client modules, ./card.tsx as a server one. */
const resolveDirective: transforms.ResolveDirective = async (
  source,
  _importer,
  importedName,
) => {
  await Promise.resolve();

  switch (source) {
    case "./heavy.tsx":
      return {
        kind: "client",
        path: "/app/components/heavy.tsx",
        exportName: importedName,
      };
    case "ui-kit":
      return {
        kind: "client",
        path: "/app/node_modules/ui-kit/dist/index.js",
        exportName: importedName,
      };
    case "./card.tsx":
      return {
        kind: "server",
        path: "/app/components/card.tsx",
        exportName: importedName,
      };
    default:
      return null;
  }
};

const OPTIONS: transforms.IslandAliasOptions = {
  ids: IDS,
  resolveDirective,
  aliasSpecifier: (path) => `\0laroux-alias:${path}`,
  defaultStrategyIsLoad: true,
};

const page = (
  island: string,
  imports = "",
): string => `import { Island, ClientOnly } from "@eserstack/laroux/client";
import { load, visible } from "@eserstack/laroux/islands";
import { Heavy } from "./heavy.tsx";
import { Card } from "./card.tsx";
import { Missing } from "./missing.tsx";
import * as ui from "ui-kit";
${imports}
export default function Page({ strategy }: { strategy: unknown }) {
  return <main>${island}</main>;
}
`;

const transform = async (
  island: string,
  options = OPTIONS,
): Promise<transforms.IslandAliasResult | null> =>
  await transforms.transformIslandAliases(
    moduleOf("/app/routes/page.tsx", page(island)),
    options,
  );

nodeTest.describe("transformIslandAliases", () => {
  nodeTest.it(
    "aliases the direct client children of an Island that is not load()",
    async () => {
      const result = await transform(
        `<Island when={visible()}><Heavy n={1} /><ui.Toggle /></Island>`,
      );
      const heavyRef = await transforms.clientReferenceId(
        "/app/components/heavy.tsx",
        IDS,
      );
      const uiRef = await transforms.clientReferenceId(
        "/app/node_modules/ui-kit/dist/index.js",
        IDS,
      );
      const code = result?.code ?? "";

      assert.assertEquals(
        result?.aliases.map((alias) => [alias.aliasId, alias.exportName]),
        [
          [`${heavyRef}~d`, "Heavy"],
          [`${uiRef}~d`, "Toggle"],
        ],
      );
      assert.assertStringIncludes(
        code,
        `import { Heavy as $$laroux_alias_0 } from ${JSON.stringify("\0laroux-alias:/app/components/heavy.tsx")};`,
      );
      assert.assertStringIncludes(code, "_jsx($$laroux_alias_0, { n: 1 })");
      assert.assertStringIncludes(code, "_jsx($$laroux_alias_1, {})");
      assert.assertStringIncludes(
        code,
        `${transforms.ALIASES_PROP}: ${JSON.stringify([`${heavyRef}~d`, `${uiRef}~d`])},`,
      );
      assert.assertEquals(result?.warnings, []);
    },
  );

  nodeTest.it("leaves an Island with when={load()} alone", async () => {
    assert.assertEquals(
      await transform(`<Island when={load()}><Heavy /></Island>`),
      null,
    );
  });

  nodeTest.it(
    "follows the default strategy for an Island without when",
    async () => {
      assert.assertEquals(await transform(`<Island><Heavy /></Island>`), null);

      const deferred = await transform(`<Island><Heavy /></Island>`, {
        ...OPTIONS,
        defaultStrategyIsLoad: false,
      });

      assert.assertEquals(deferred?.aliases.length, 1);
    },
  );

  nodeTest.it(
    "aliases when the strategy is not static, and under ClientOnly",
    async () => {
      const dynamic = await transform(
        `<Island when={strategy}><Heavy /></Island>`,
      );
      const clientOnly = await transform(`<ClientOnly><Heavy /></ClientOnly>`);

      assert.assertEquals(dynamic?.aliases.length, 1);
      assert.assertEquals(clientOnly?.aliases.length, 1);
    },
  );

  nodeTest.it("leaves a reference passed as a prop value alone", async () => {
    const result = await transform(
      `<Island when={visible()} fallback={<Heavy />}><ui.Tabs panel={Heavy} /></Island>`,
    );
    const code = result?.code ?? "";

    assert.assertEquals(
      result?.aliases.map((alias) => alias.exportName),
      ["Tabs"],
    );
    assert.assertStringIncludes(code, "panel: Heavy");
    assert.assertStringIncludes(
      code,
      "fallback: /* @__PURE__ */ _jsx(Heavy, {})",
    );
  });

  nodeTest.it("leaves server children and local components alone", async () => {
    assert.assertEquals(
      await transform(`<Island when={visible()}><Card /><section /></Island>`),
      null,
    );
  });

  nodeTest.it(
    "falls back to eager loading with a warning when resolution fails",
    async () => {
      const result = await transform(
        `<Island when={visible()}><Missing /></Island>`,
      );

      assert.assertEquals(result?.aliases, []);
      assert.assertEquals(
        result?.warnings.map((warning) => warning.code),
        ["ISLAND_ALIAS_UNRESOLVED"],
      );
      assert.assertStringIncludes(result?.code ?? "", "_jsx(Missing, {})");
    },
  );

  nodeTest.it(
    'imports one alias per module export and keeps a "use client" directive first',
    async () => {
      const source = moduleOf(
        "/app/components/panel.tsx",
        `"use client";\nimport { Island } from "@eserstack/laroux/client";\nimport { visible } from "@eserstack/laroux/islands";\nimport { Heavy } from "./heavy.tsx";\nexport function Panel() {\n  return <><Island when={visible()}><Heavy /></Island><Island when={visible()}><Heavy /></Island></>;\n}\n`,
      );
      const result = await transforms.transformIslandAliases(source, OPTIONS);
      const code = result?.code ?? "";

      assert.assert(code.startsWith('"use client";'));
      assert.assertEquals(
        code.split("import { Heavy as $$laroux_alias_0 }").length,
        2,
      );
      assert.assertEquals(result?.aliases.length, 1);
    },
  );
});
