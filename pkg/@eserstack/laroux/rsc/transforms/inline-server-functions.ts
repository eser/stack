// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as pluginRsc from "@vitejs/plugin-rsc/transforms";
import * as analyze from "./analyze.ts";
import * as ast from "./ast.ts";
import * as codegen from "./codegen.ts";
import * as errors from "./errors.ts";
import * as ids from "./ids.ts";
import type {
  AstNode,
  IdContext,
  Program,
  RuntimeImport,
  ServerReference,
  SourceModule,
  TransformWarning,
} from "./types.ts";

const REGISTER = "$$laroux_register";
const SEAL = "$$laroux_seal";
const UNSEAL = "$$laroux_unseal";

/** The name plugin-rsc gives a hoisted function with no name of its own. */
const ANONYMOUS = "anonymous_server_function";

const HOISTED_NAME = /^\$\$hoist_\d+_(.+)$/;

export type InlineServerFunctionOptions = {
  readonly ids: IdContext;
  /** `register(fn, id)`: adds a server function to the reference table. */
  readonly register: RuntimeImport;
  /** `seal(values, id)`: a promise of the sealed closure values. */
  readonly seal: RuntimeImport;
  /** `unseal(sealed, id)`: the closure values, or a 400 for a forgery. */
  readonly unseal: RuntimeImport;
};

export type InlineServerFunctionResult = {
  readonly code: string;
  readonly references: readonly ServerReference[];
  readonly warnings: readonly TransformWarning[];
};

type Hoisted = {
  readonly hoistedName: string;
  readonly start: number;
  readonly functionName: string;
  readonly anonymous: boolean;
  readonly captures: number;
};

/** The export name of the top-level statement around offset. */
const enclosingExport = (program: Program, offset: number): string => {
  const top = ast.topLevelAt(program, offset);

  if (top === null) {
    return "?";
  }

  if (top.type === "ExportDefaultDeclaration") {
    return "default";
  }

  const declaration: AstNode | null =
    top.type === "ExportNamedDeclaration" ? ast.child(top, "declaration") : top;

  if (declaration === null) {
    return "?";
  }

  const id = ast.nameOf(ast.child(declaration, "id"));

  if (id !== null) {
    return id;
  }

  const first = ast.children(declaration, "declarations")[0];

  return (
    (first === undefined ? null : ast.nameOf(ast.child(first, "id"))) ?? "?"
  );
};

const hoist = (
  source: SourceModule,
  runtime: (
    value: string,
    name: string,
    meta: { valueNode: unknown; bindVars: string[] },
  ) => string,
  encode?: (value: string, name: string) => string,
  decode?: (value: string, name: string) => string,
): { names: string[]; output: string } => {
  try {
    const result = pluginRsc.transformHoistInlineDirective(
      source.code,
      source.program as never,
      {
        directive: "use server",
        rejectNonAsyncFunction: true,
        runtime: runtime as never,
        ...(encode === undefined ? {} : { encode }),
        ...(decode === undefined ? {} : { decode }),
      },
    );

    return { names: result.names, output: result.output.toString() };
  } catch (error) {
    return errors.fromPluginError(error, source.path);
  }
};

/**
 * The rsc graph's form of a module with inline "use server" functions and no
 * module-level directive (doc-3 sections 6.1 and 6.3): each function is
 * hoisted to an export and registered, its closure values travel as one
 * sealed bound argument (`$$hoist.bind(null, seal([...], id))`), and the
 * hoisted function unseals them first. A named function's id hashes
 * `$$inline:<enclosing export>:<name>`, so inserting another inline function
 * keeps it; an anonymous one hashes its ordinal among the module's hoisted
 * functions, which shifts on reorder, and gets an ANONYMOUS_INLINE_ID
 * warning. Returns null when the module has no inline server function.
 */
export const transformInlineServerFunctions = async (
  source: SourceModule,
  options: InlineServerFunctionOptions,
): Promise<InlineServerFunctionResult | null> => {
  const analysis = analyze.analyzeModule(source);

  if (analysis.directive !== null || !analysis.hasInlineServer) {
    return null;
  }

  codegen.assertNoReservedNames(source);

  // A first pass finds the functions, their names and captures; the ids
  // they need come from WebCrypto, which is async, so the second pass
  // writes them.
  const found: Hoisted[] = [];

  hoist(source, (value, name, meta) => {
    const node = ast.isNode(meta.valueNode) ? meta.valueNode : null;
    const own = node === null ? null : ast.nameOf(ast.child(node, "id"));
    const inferred = HOISTED_NAME.exec(name)?.[1] ?? name;
    const anonymous = own === null && inferred === ANONYMOUS;

    found.push({
      hoistedName: name,
      start: node?.start ?? 0,
      functionName: anonymous ? name : (own ?? inferred),
      anonymous,
      captures: meta.bindVars.length,
    });

    return value;
  });

  const path = ids.idPathOf(source.path, options.ids.root);
  const references: ServerReference[] = [];
  const warnings: TransformWarning[] = [];
  const idByHoisted = new Map<string, string>();
  const seen = new Map<string, number>();

  const idNames = found.map(
    (fn) =>
      `$$inline:${enclosingExport(source.program, fn.start)}:${fn.functionName}`,
  );
  const idList = await Promise.all(
    found.map(
      async (fn, index) =>
        await ids.deriveId({
          kind: "action",
          salt: options.ids.salt,
          path,
          exportName: idNames[index] ?? "",
          flags: fn.captures > 0 ? ids.ActionFlags.sealedBound : 0,
        }),
    ),
  );

  for (const [index, fn] of found.entries()) {
    const idName = idNames[index] ?? "";

    if (seen.has(idName)) {
      throw new errors.TransformError(
        "DUPLICATE_INLINE_NAME",
        `two inline server functions would share the id name ${idName}; rename one`,
        source.path,
        fn.start,
      );
    }

    seen.set(idName, fn.start);

    const flags = fn.captures > 0 ? ids.ActionFlags.sealedBound : 0;
    const id = idList[index] ?? "";

    idByHoisted.set(fn.hoistedName, id);
    references.push({
      id,
      exportName: fn.hoistedName,
      idName,
      flags,
      inline: true,
    });

    if (fn.anonymous) {
      warnings.push({
        code: "ANONYMOUS_INLINE_ID",
        message: `an anonymous inline server function's id uses its position (${fn.hoistedName}); an open page that posts it after the functions above it change runs another function, so name it`,
        path: source.path,
        start: fn.start,
      });
    }
  }

  const idOf = (name: string): string =>
    codegen.quote(idByHoisted.get(name) ?? "");
  const { output } = hoist(
    source,
    (value, name) => `${REGISTER}(${value}, ${idOf(name)})`,
    (value, name) => `${SEAL}(${value}, ${idOf(name)})`,
    (value, name) => `await ${UNSEAL}(${value}, ${idOf(name)})`,
  );
  const imports = codegen.runtimeImports([
    [REGISTER, options.register],
    [SEAL, options.seal],
    [UNSEAL, options.unseal],
  ]);

  return { code: imports + output, references, warnings };
};
