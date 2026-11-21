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

const resolveDirective: transforms.ResolveDirective = async (
  source,
  _importer,
  importedName,
) => {
  await Promise.resolve();

  if (source === "./reviews.tsx") {
    return {
      kind: "server",
      path: "/app/components/reviews.tsx",
      exportName: importedName,
    };
  }

  if (source === "./counter.tsx") {
    return {
      kind: "client",
      path: "/app/components/counter.tsx",
      exportName: importedName,
    };
  }

  return null;
};

const OPTIONS: transforms.DeferRegistrationOptions = {
  ids: IDS,
  resolveDirective,
  segment: "routes/product/[id]/page.tsx",
};

const page = (
  defer: string,
  extra = "",
): string => `import { Defer } from "@eserstack/laroux/rsc/server";
import { LatestReviews } from "./reviews.tsx";
import { Counter } from "./counter.tsx";
import { Unknown } from "./unknown.tsx";
${extra}
export default function Page({ id, sort }: { id: string; sort: string[] }) {
  return <main>${defer}</main>;
}
`;

const transform = async (
  defer: string,
  extra = "",
): Promise<transforms.DeferRegistrationResult | null> =>
  await transforms.transformDeferRegistrations(
    moduleOf("/app/routes/product/[id]/page.tsx", page(defer, extra)),
    OPTIONS,
  );

const rejectsWith = async (
  defer: string,
  code: transforms.TransformErrorCode,
  extra = "",
): Promise<void> => {
  const error = await assert.assertRejects(
    () => transform(defer, extra),
    transforms.TransformError,
  );

  assert.assertEquals(error.code, code);
};

nodeTest.describe("transformDeferRegistrations", () => {
  nodeTest.it(
    "registers the child with its segment and search params",
    async () => {
      const result = await transform(
        `<Defer mode="fetch" props="sealed" bind="page" searchParams={["sort", "page"]} fallback={<p>Loading</p>}><LatestReviews productId={id} /></Defer>`,
      );
      const islandId = await transforms.deriveId({
        kind: "island",
        salt: "app",
        path: "components/reviews.tsx",
        exportName: "LatestReviews",
      });

      assert.assertEquals(result?.registrations, [
        {
          islandId,
          path: "/app/components/reviews.tsx",
          exportName: "LatestReviews",
          importer: "/app/routes/product/[id]/page.tsx",
          segment: "routes/product/[id]/page.tsx",
          searchParams: ["sort", "page"],
        },
      ]);
      assert.assertStringIncludes(
        result?.code ?? "",
        `${transforms.ISLAND_ID_PROP}: ${JSON.stringify(islandId)},`,
      );
    },
  );

  nodeTest.it(
    "registers an exported component of the same module",
    async () => {
      const result = await transform(
        "<Defer><Stats id={id} /></Defer>",
        "export async function Stats({ id }: { id: string }) { return <p>{id}</p>; }",
      );

      assert.assertEquals(result?.registrations[0]?.exportName, "Stats");
      assert.assertEquals(
        result?.registrations[0]?.path,
        "/app/routes/product/[id]/page.tsx",
      );
    },
  );

  nodeTest.it("returns null for a module without a Defer", async () => {
    assert.assertEquals(
      await transforms.transformDeferRegistrations(
        moduleOf("/app/a.tsx", "export const A = () => <p />;"),
        OPTIONS,
      ),
      null,
    );
  });

  const errorCases: readonly (readonly [
    string,
    string,
    transforms.TransformErrorCode,
    string?,
  ])[] = [
    ["no child", "<Defer fallback={<p />} />", "DEFER_CHILD"],
    [
      "two children",
      "<Defer><LatestReviews /><LatestReviews /></Defer>",
      "DEFER_CHILD",
    ],
    ["a text child", "<Defer>text</Defer>", "DEFER_CHILD"],
    ["a client component child", "<Defer><Counter /></Defer>", "DEFER_CHILD"],
    ["an unresolved child", "<Defer><Unknown /></Defer>", "DEFER_CHILD"],
    [
      "a module-level component that is not exported",
      "<Defer><Local /></Defer>",
      "DEFER_CHILD",
      "const Local = () => null;",
    ],
    ["an intrinsic element", "<Defer><section /></Defer>", "DEFER_CHILD"],
    [
      "children on the child",
      "<Defer><LatestReviews>more</LatestReviews></Defer>",
      "DEFER_SLOT",
    ],
    [
      "an element prop",
      "<Defer><LatestReviews header={<h2 />} /></Defer>",
      "DEFER_SLOT",
    ],
    [
      "element props in an array",
      "<Defer><LatestReviews items={[<li />]} /></Defer>",
      "DEFER_SLOT",
    ],
    [
      "computed search params",
      "<Defer searchParams={sort}><LatestReviews /></Defer>",
      "DEFER_OPTION",
    ],
    [
      "a non-literal search param",
      "<Defer searchParams={[id]}><LatestReviews /></Defer>",
      "DEFER_OPTION",
    ],
    [
      "an unknown mode",
      '<Defer mode="later"><LatestReviews /></Defer>',
      "DEFER_OPTION",
    ],
    [
      "a computed props mode",
      "<Defer props={id}><LatestReviews /></Defer>",
      "DEFER_OPTION",
    ],
  ];

  for (const [name, defer, code, extra] of errorCases) {
    nodeTest.it(`fails the build on ${name}`, async () => {
      await rejectsWith(defer, code, extra);
    });
  }
});

nodeTest.describe("checkModuleImports", () => {
  const codes = (
    code: string,
    options: transforms.ImportCheckOptions,
  ): transforms.TransformErrorCode[] =>
    transforms
      .checkModuleImports(moduleOf("/app/m.ts", code), options)
      .map((error) => error.code);

  nodeTest.it("keeps server-only modules out of the client graph", () => {
    const code = `import "server-only";\nimport * as server from "@eserstack/laroux/rsc/server";\nexport { handler } from "@eserstack/laroux/server";\nconst rsc = import("@eserstack/laroux/rsc");\nimport * as client from "@eserstack/laroux/client";\nexport { client, rsc, server };`;

    assert.assertEquals(codes(code, { environment: "client", appCode: true }), [
      "SERVER_IMPORT_IN_CLIENT",
      "SERVER_IMPORT_IN_CLIENT",
      "SERVER_IMPORT_IN_CLIENT",
      "SERVER_IMPORT_IN_CLIENT",
    ]);
    assert.assertEquals(codes(code, { environment: "rsc", appCode: true }), []);
  });

  nodeTest.it("keeps client-only out of the server graph", () => {
    assert.assertEquals(
      codes(`import "client-only";`, { environment: "rsc", appCode: false }),
      ["CLIENT_ONLY_IN_SERVER"],
    );
    assert.assertEquals(
      codes(`import "client-only";`, { environment: "client", appCode: false }),
      [],
    );
  });

  nodeTest.it("keeps laroux's internal subpaths out of app code", () => {
    const code = `import * as ssr from "@eserstack/laroux/ssr";\nimport * as browser from "@eserstack/laroux/browser";\nexport { browser, ssr };`;

    assert.assertEquals(codes(code, { environment: "ssr", appCode: true }), [
      "FRAMEWORK_INTERNAL_IMPORT",
      "FRAMEWORK_INTERNAL_IMPORT",
    ]);
    assert.assertEquals(
      codes(code, { environment: "ssr", appCode: false }),
      [],
    );
  });

  nodeTest.it("fails a non-literal dynamic import in a server graph", () => {
    const code =
      "export const load = (name: string) => import(`./pages/${name}.ts`);";

    assert.assertEquals(codes(code, { environment: "rsc", appCode: true }), [
      "NON_LITERAL_DYNAMIC_IMPORT",
    ]);
    assert.assertEquals(codes(code, { environment: "ssr", appCode: true }), [
      "NON_LITERAL_DYNAMIC_IMPORT",
    ]);
    assert.assertEquals(
      codes(code, { environment: "client", appCode: true }),
      [],
    );
    assert.assertEquals(
      codes("export const a = import(`./a.ts`);", {
        environment: "rsc",
        appCode: true,
      }),
      [],
    );
  });
});
