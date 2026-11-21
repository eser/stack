// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as rolldownUtils from "rolldown/utils";
import * as transforms from "./mod.ts";

const IDS = { salt: "app", root: "/app" } as const;
const CLIENT_REFERENCE = {
  module: "@eserstack/laroux/rsc",
  name: "clientReference",
} as const;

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

const COUNTER = `"use client";
import { useState } from "react";

export type CounterProps = { readonly start: number };
export interface Theme { readonly dark: boolean }
export const { Badge, Label } = { Badge: () => null, Label: () => null };
const Local = () => null;
export { Local as Renamed };
export { Toggle } from "./toggle.tsx";
export default function Counter({ start }: CounterProps) {
  const [count, setCount] = useState(start);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}
`;

nodeTest.describe("analyzeModule", () => {
  nodeTest.it("finds the module directive and inline server functions", () => {
    const cases: readonly (readonly [
      string,
      transforms.ModuleDirective,
      boolean,
    ])[] = [
      [`"use client";\nexport const a = 1;`, "use client", false],
      [`"use server";\nexport async function a() {}`, "use server", false],
      [`export async function a() { "use server"; }`, null, true],
      [`export const a = "use server";`, null, false],
    ];

    for (const [code, directive, inline] of cases) {
      assert.assertEquals(
        transforms.analyzeModule(moduleOf("/app/m.ts", code)),
        {
          directive,
          hasInlineServer: inline,
        },
      );
    }
  });

  nodeTest.it('fails on inline "use server" in a "use client" module', () => {
    const error = assert.assertThrows(
      () =>
        transforms.analyzeModule(
          moduleOf(
            "/app/m.ts",
            `"use client";\nexport function A() { async function save() { "use server"; } return save; }`,
          ),
        ),
      transforms.TransformError,
    );

    assert.assertEquals(error.code, "INLINE_SERVER_IN_CLIENT");
  });
});

nodeTest.describe("transformClientModule", () => {
  nodeTest.it(
    "proxies every runtime export and drops the type-only ones",
    async () => {
      const result = await transforms.transformClientModule(
        moduleOf("/app/components/counter.tsx", COUNTER),
        {
          ids: IDS,
          clientReference: CLIENT_REFERENCE,
        },
      );
      const refId = await transforms.clientReferenceId(
        "/app/components/counter.tsx",
        IDS,
      );

      assert.assertEquals(result?.reference, {
        refId,
        path: "components/counter.tsx",
        exportNames: ["Badge", "Label", "Renamed", "Toggle", "default"],
      });

      for (const name of result?.reference.exportNames ?? []) {
        assert.assertStringIncludes(
          result?.code ?? "",
          `$$laroux_client_reference(${JSON.stringify(refId)}, ${JSON.stringify(name)})`,
        );
      }

      assert.assertFalse((result?.code ?? "").includes("useState"));
    },
  );

  nodeTest.it("gives a package module one id in any store layout", async () => {
    const code = `"use client";\nexport const Toggle = () => null;`;
    const flat = await transforms.transformClientModule(
      moduleOf("/app/node_modules/ui-kit/toggle.js", code),
      { ids: IDS, clientReference: CLIENT_REFERENCE },
    );
    const pnpm = await transforms.transformClientModule(
      moduleOf(
        "/app/node_modules/.pnpm/ui-kit@2.0.0/node_modules/ui-kit/toggle.js",
        code,
      ),
      { ids: IDS, clientReference: CLIENT_REFERENCE },
    );

    assert.assertEquals(pnpm?.reference.refId, flat?.reference.refId);
    assert.assertEquals(flat?.reference.path, "ui-kit/toggle.js");
  });

  nodeTest.it("returns null for a module without the directive", async () => {
    assert.assertEquals(
      await transforms.transformClientModule(
        moduleOf("/app/lib.ts", "export const a = 1;"),
        {
          ids: IDS,
          clientReference: CLIENT_REFERENCE,
        },
      ),
      null,
    );
  });

  nodeTest.it("fails on export *", async () => {
    const error = await assert.assertRejects(
      () =>
        transforms.transformClientModule(
          moduleOf("/app/barrel.ts", `"use client";\nexport * from "./a.ts";`),
          {
            ids: IDS,
            clientReference: CLIENT_REFERENCE,
          },
        ),
      transforms.TransformError,
    );

    assert.assertEquals(error.code, "EXPORT_ALL");
  });
});
