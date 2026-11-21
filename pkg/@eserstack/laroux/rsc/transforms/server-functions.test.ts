// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as rolldownUtils from "rolldown/utils";
import * as transforms from "./mod.ts";

const ROOT = "/app";
const IDS = { salt: "app", root: ROOT } as const;
const REGISTER = {
  module: "@eserstack/laroux/rsc",
  name: "registerServerReference",
} as const;
const CREATE = {
  module: "react-server-dom-webpack/client",
  name: "createServerReference",
} as const;
const CALL = {
  module: "@eserstack/laroux/browser",
  name: "callServer",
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

const rejectsWith = async (
  run: () => Promise<unknown>,
  code: transforms.TransformErrorCode,
): Promise<void> => {
  const error = await assert.assertRejects(run, transforms.TransformError);

  assert.assertEquals(error.code, code);
};

const ACTIONS = `"use server";
import { defineAction, defineQuery } from "@eserstack/laroux/actions";
import * as actions from "@eserstack/laroux/actions";

export async function plain(input: string): Promise<string> { return input; }
export const arrow = async () => 1;
const inner = async () => 2;
export { inner as renamed };
export { external } from "./external.ts";
export const save = defineAction({ state: true }, async (prev: unknown, data: FormData) => data);
export const keep = defineAction({ state: true, usesPrevState: true }, async (prev: unknown) => prev);
export const fast = actions.defineAction({ concurrency: "parallel", accept: "json" }, async () => 3);
export const sealed = defineAction({ bound: "sealed" }, async () => 4);
export const list = defineQuery({ input: (value: unknown) => value }, async () => []);
export const bare = defineAction(async () => 5);
export default async function () {}
`;

const referencesBy = (
  result: transforms.ServerFunctionsResult | null,
): Record<string, transforms.ServerReference> =>
  Object.fromEntries(
    (result?.references ?? []).map((reference) => [
      reference.exportName,
      reference,
    ]),
  );

nodeTest.describe("transformServerModule", () => {
  nodeTest.it("registers every export shape with its id", async () => {
    const result = await transforms.transformServerModule(
      moduleOf("/app/actions.ts", ACTIONS),
      {
        ids: IDS,
        register: REGISTER,
      },
    );
    const byName = referencesBy(result);

    assert.assertEquals(Object.keys(byName).sort(), [
      "arrow",
      "bare",
      "default",
      "external",
      "fast",
      "keep",
      "list",
      "plain",
      "renamed",
      "save",
      "sealed",
    ]);

    for (const reference of Object.values(byName)) {
      assert.assertStringIncludes(result?.code ?? "", `$$laroux_register(`);
      assert.assertStringIncludes(
        result?.code ?? "",
        JSON.stringify(reference.id),
      );
      assert.assertEquals(reference.inline, false);
      assert.assertEquals(reference.idName, reference.exportName);
    }

    assert.assertStringIncludes(
      result?.code ?? "",
      'import { registerServerReference as $$laroux_register } from "@eserstack/laroux/rsc";',
    );
  });

  nodeTest.it(
    "sets the flags byte from the client-visible options",
    async () => {
      const byName = referencesBy(
        await transforms.transformServerModule(
          moduleOf("/app/actions.ts", ACTIONS),
          { ids: IDS, register: REGISTER },
        ),
      );
      const flags = transforms.ActionFlags;

      assert.assertEquals(byName["plain"]?.flags, 0);
      assert.assertEquals(byName["bare"]?.flags, 0);
      assert.assertEquals(
        byName["save"]?.flags,
        flags.state | flags.prevStateOpaque,
      );
      assert.assertEquals(byName["keep"]?.flags, flags.state);
      assert.assertEquals(
        byName["fast"]?.flags,
        flags.parallel | flags.jsonAccept,
      );
      assert.assertEquals(byName["sealed"]?.flags, flags.sealedBound);
      assert.assertEquals(byName["list"]?.flags, flags.query);

      for (const reference of Object.values(byName)) {
        assert.assertEquals(
          transforms.readIdFlags(reference.id),
          reference.flags,
        );
      }
    },
  );

  nodeTest.it(
    "gives the same ids in another build and another checkout",
    async () => {
      const first = referencesBy(
        await transforms.transformServerModule(
          moduleOf("/app/actions.ts", ACTIONS),
          { ids: IDS, register: REGISTER },
        ),
      );
      const second = referencesBy(
        await transforms.transformServerModule(
          moduleOf("/srv/build/app/actions.ts", ACTIONS),
          {
            ids: { salt: "app", root: "/srv/build/app" },
            register: REGISTER,
          },
        ),
      );

      assert.assertEquals(second, first);
    },
  );

  nodeTest.it(
    "changes only the flags byte when a client-visible option changes",
    async () => {
      const before = referencesBy(
        await transforms.transformServerModule(
          moduleOf("/app/actions.ts", ACTIONS),
          { ids: IDS, register: REGISTER },
        ),
      )["fast"];
      const after = referencesBy(
        await transforms.transformServerModule(
          moduleOf(
            "/app/actions.ts",
            ACTIONS.replace('concurrency: "parallel"', 'concurrency: "serial"'),
          ),
          { ids: IDS, register: REGISTER },
        ),
      )["fast"];

      assert.assertNotEquals(after?.id, before?.id);
      assert.assertEquals(after?.id.slice(2), before?.id.slice(2));
      assert.assertEquals(after?.flags, transforms.ActionFlags.jsonAccept);
    },
  );

  nodeTest.it("returns null for a module without the directive", async () => {
    assert.assertEquals(
      await transforms.transformServerModule(
        moduleOf("/app/lib.ts", "export const a = 1;"),
        {
          ids: IDS,
          register: REGISTER,
        },
      ),
      null,
    );
  });

  const errorCases: readonly (readonly [
    string,
    string,
    transforms.TransformErrorCode,
  ])[] = [
    [
      "a value export",
      `"use server";\nexport const limit = 10;`,
      "NOT_A_FUNCTION",
    ],
    [
      "a sync function",
      `"use server";\nexport function run() {}`,
      "NOT_A_FUNCTION",
    ],
    ["a class", `"use server";\nexport class Store {}`, "NOT_A_FUNCTION"],
    [
      "a destructured object",
      `"use server";\nexport const { a, b } = { a: async () => 1, b: async () => 2 };`,
      "NOT_A_FUNCTION",
    ],
    ["export *", `"use server";\nexport * from "./other.ts";`, "EXPORT_ALL"],
    [
      "both directives",
      `"use server";\n"use client";\nexport async function a() {}`,
      "BOTH_DIRECTIVES",
    ],
    [
      "an option held in a variable",
      `"use server";\nimport { defineAction } from "@eserstack/laroux/actions";\nconst options = { state: true };\nexport const a = defineAction(options, async () => 1);`,
      "NON_LITERAL_OPTION",
    ],
    [
      "options behind a spread",
      `"use server";\nimport { defineAction } from "@eserstack/laroux/actions";\nconst base = {};\nexport const a = defineAction({ ...base }, async () => 1);`,
      "NON_LITERAL_OPTION",
    ],
    [
      "a computed option value",
      `"use server";\nimport { defineAction } from "@eserstack/laroux/actions";\nconst mode = "parallel";\nexport const a = defineAction({ concurrency: mode }, async () => 1);`,
      "NON_LITERAL_OPTION",
    ],
    [
      "an option outside its values",
      `"use server";\nimport { defineAction } from "@eserstack/laroux/actions";\nexport const a = defineAction({ accept: "xml" }, async () => 1);`,
      "NON_LITERAL_OPTION",
    ],
    [
      "a reserved name",
      `"use server";\nexport async function $$laroux_x() {}`,
      "RESERVED_NAME",
    ],
  ];

  for (const [name, code, expected] of errorCases) {
    nodeTest.it(`fails the build on ${name}`, async () => {
      await rejectsWith(
        () =>
          transforms.transformServerModule(moduleOf("/app/bad.ts", code), {
            ids: IDS,
            register: REGISTER,
          }),
        expected,
      );
    });
  }
});

nodeTest.describe("transformServerReferenceStubs", () => {
  nodeTest.it("gives the client the ids the rsc graph registers", async () => {
    const source = moduleOf("/app/actions.ts", ACTIONS);
    const server = referencesBy(
      await transforms.transformServerModule(source, {
        ids: IDS,
        register: REGISTER,
      }),
    );
    const client = await transforms.transformServerReferenceStubs(source, {
      ids: IDS,
      createServerReference: CREATE,
      callServer: CALL,
    });

    assert.assertEquals(referencesBy(client), server);

    for (const reference of Object.values(server)) {
      assert.assertStringIncludes(
        client?.code ?? "",
        `$$laroux_create_server_reference(${JSON.stringify(reference.id)}, $$laroux_call_server)`,
      );
    }

    assert.assertFalse((client?.code ?? "").includes("async (prev"));
  });

  nodeTest.it("throws when the ssr graph calls a stub", async () => {
    const ssr = await transforms.transformServerReferenceStubs(
      moduleOf("/app/actions.ts", ACTIONS),
      {
        ids: IDS,
        createServerReference: CREATE,
      },
    );

    assert.assertStringIncludes(
      ssr?.code ?? "",
      "called during server rendering",
    );
    assert.assertFalse((ssr?.code ?? "").includes("$$laroux_call_server"));
  });

  nodeTest.it("fails on what the rsc graph fails on", async () => {
    await rejectsWith(
      () =>
        transforms.transformServerReferenceStubs(
          moduleOf("/app/bad.ts", `"use server";\nexport const limit = 10;`),
          {
            ids: IDS,
            createServerReference: CREATE,
            callServer: CALL,
          },
        ),
      "NOT_A_FUNCTION",
    );
  });
});
