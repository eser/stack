// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as rolldownUtils from "rolldown/utils";
import * as transforms from "./mod.ts";

const IDS = { salt: "app", root: "/app" } as const;
const RUNTIME = {
  ids: IDS,
  register: {
    module: "@eserstack/laroux/rsc",
    name: "registerServerReference",
  },
  seal: { module: "@eserstack/laroux/rsc", name: "sealBound" },
  unseal: { module: "@eserstack/laroux/rsc", name: "unsealBound" },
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

const PAGE = `export default function Page({ id }: { id: string }) {
  async function rename(data: FormData) {
    "use server";
    return [id, data.get("name")];
  }
  return <form action={rename} />;
}

export function Toolbar() {
  const refresh = async () => {
    "use server";
    return 1;
  };
  return <button formAction={refresh} />;
}
`;

const byIdName = (
  result: transforms.InlineServerFunctionResult | null,
): Record<string, transforms.ServerReference> =>
  Object.fromEntries(
    (result?.references ?? []).map((reference) => [
      reference.idName,
      reference,
    ]),
  );

nodeTest.describe("transformInlineServerFunctions", () => {
  nodeTest.it("hoists, registers and seals the captured values", async () => {
    const result = await transforms.transformInlineServerFunctions(
      moduleOf("/app/routes/page.tsx", PAGE),
      RUNTIME,
    );
    const references = byIdName(result);
    const rename = references["$$inline:default:rename"];
    const refresh = references["$$inline:Toolbar:refresh"];

    assert.assertEquals(Object.keys(references).sort(), [
      "$$inline:Toolbar:refresh",
      "$$inline:default:rename",
    ]);
    assert.assertEquals(rename?.flags, transforms.ActionFlags.sealedBound);
    assert.assertEquals(refresh?.flags, 0);
    assert.assertEquals(rename?.inline, true);
    assert.assertMatch(rename?.exportName ?? "", /^\$\$hoist_\d+_rename$/);

    const code = result?.code ?? "";
    const renameId = JSON.stringify(rename?.id);

    assert.assertStringIncludes(
      code,
      `$$laroux_register(${rename?.exportName}, ${renameId}).bind(null, $$laroux_seal([id], ${renameId}))`,
    );
    assert.assertStringIncludes(
      code,
      `const [id] = await $$laroux_unseal($$hoist_encoded, ${renameId});`,
    );
    assert.assertStringIncludes(
      code,
      `export async function ${rename?.exportName}(`,
    );
    assert.assertStringIncludes(
      code,
      'import { sealBound as $$laroux_seal } from "@eserstack/laroux/rsc";',
    );
    assert.assertEquals(result?.warnings, []);
  });

  nodeTest.it(
    "keeps a named function's id when another one is inserted above it",
    async () => {
      const before = byIdName(
        await transforms.transformInlineServerFunctions(
          moduleOf("/app/routes/page.tsx", PAGE),
          RUNTIME,
        ),
      );
      const inserted = PAGE.replace(
        "  async function rename",
        `  async function archive() {\n    "use server";\n    return id;\n  }\n  const anon = <button formAction={async () => { "use server"; return 0; }} />;\n  async function rename`,
      );
      const after = byIdName(
        await transforms.transformInlineServerFunctions(
          moduleOf("/app/routes/page.tsx", inserted),
          RUNTIME,
        ),
      );

      assert.assertEquals(
        after["$$inline:default:rename"]?.id,
        before["$$inline:default:rename"]?.id,
      );
      assert.assertEquals(
        after["$$inline:Toolbar:refresh"]?.id,
        before["$$inline:Toolbar:refresh"]?.id,
      );
      assert.assertNotEquals(
        after["$$inline:default:rename"]?.exportName,
        before["$$inline:default:rename"]?.exportName,
      );
    },
  );

  nodeTest.it(
    "gives an anonymous function an ordinal id that shifts, with a warning",
    async () => {
      const anonymous = `export function Row() {\n  return <button formAction={async () => { "use server"; return 1; }} />;\n}\n`;
      const first = await transforms.transformInlineServerFunctions(
        moduleOf("/app/row.tsx", anonymous),
        RUNTIME,
      );
      const shifted = await transforms.transformInlineServerFunctions(
        moduleOf(
          "/app/row.tsx",
          `export async function top() {\n  "use server";\n}\n${anonymous}`.replace(
            "export async function top",
            "async function top",
          ),
        ),
        RUNTIME,
      );

      assert.assertEquals(
        first?.warnings.map((warning) => warning.code),
        ["ANONYMOUS_INLINE_ID"],
      );
      assert.assertEquals(
        first?.references[0]?.idName,
        "$$inline:Row:$$hoist_0_anonymous_server_function",
      );
      assert.assertEquals(
        shifted?.references.find((reference) =>
          reference.idName.startsWith("$$inline:Row:"),
        )?.idName,
        "$$inline:Row:$$hoist_1_anonymous_server_function",
      );
    },
  );

  nodeTest.it(
    "returns null without inline functions or with a module directive",
    async () => {
      assert.assertEquals(
        await transforms.transformInlineServerFunctions(
          moduleOf("/app/a.ts", "export const a = 1;"),
          RUNTIME,
        ),
        null,
      );
      assert.assertEquals(
        await transforms.transformInlineServerFunctions(
          moduleOf("/app/a.ts", `"use server";\nexport async function a() {}`),
          RUNTIME,
        ),
        null,
      );
    },
  );

  nodeTest.it(
    "fails on two functions that would share an id name",
    async () => {
      const error = await assert.assertRejects(
        () =>
          transforms.transformInlineServerFunctions(
            moduleOf(
              "/app/twice.tsx",
              `export function A() {\n  const one = () => { async function save() { "use server"; } return save; };\n  const two = () => { async function save() { "use server"; } return save; };\n  return [one, two];\n}\n`,
            ),
            RUNTIME,
          ),
        transforms.TransformError,
      );

      assert.assertEquals(error.code, "DUPLICATE_INLINE_NAME");
    },
  );

  nodeTest.it("fails on a sync inline server function", async () => {
    const error = await assert.assertRejects(
      () =>
        transforms.transformInlineServerFunctions(
          moduleOf(
            "/app/sync.tsx",
            `export function A() {\n  function save() { "use server"; }\n  return save;\n}\n`,
          ),
          RUNTIME,
        ),
      transforms.TransformError,
    );

    assert.assertEquals(error.code, "NOT_A_FUNCTION");
  });
});
