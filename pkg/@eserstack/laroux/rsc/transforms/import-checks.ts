// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as ast from "./ast.ts";
import * as errors from "./errors.ts";
import type { AstNode, SourceModule } from "./types.ts";

/** The graph a module is bundled into. */
export type GraphEnvironment = "rsc" | "ssr" | "client";

export type ImportCheckOptions = {
  readonly environment: GraphEnvironment;
  /** Whether the module is app code rather than a package or laroux itself. */
  readonly appCode: boolean;
};

const SERVER_ONLY_SUBPATHS: readonly string[] = [
  "@eserstack/laroux/rsc",
  "@eserstack/laroux/server",
];

const INTERNAL_SUBPATHS: readonly string[] = [
  "@eserstack/laroux/ssr",
  "@eserstack/laroux/browser",
];

const matches = (source: string, prefixes: readonly string[]): boolean =>
  prefixes.some(
    (prefix) => source === prefix || source.startsWith(`${prefix}/`),
  );

const checkSource = (
  specifier: string,
  start: number,
  path: string,
  options: ImportCheckOptions,
): errors.TransformError | null => {
  if (
    options.environment === "client" &&
    (specifier === "server-only" || matches(specifier, SERVER_ONLY_SUBPATHS))
  ) {
    return new errors.TransformError(
      "SERVER_IMPORT_IN_CLIENT",
      `${specifier} is server-only and cannot be imported into the client graph`,
      path,
      start,
    );
  }

  if (options.environment === "rsc" && specifier === "client-only") {
    return new errors.TransformError(
      "CLIENT_ONLY_IN_SERVER",
      "client-only cannot be imported into the server graph",
      path,
      start,
    );
  }

  if (options.appCode && matches(specifier, INTERNAL_SUBPATHS)) {
    return new errors.TransformError(
      "FRAMEWORK_INTERNAL_IMPORT",
      `${specifier} is internal to laroux; app code cannot import it`,
      path,
      start,
    );
  }

  return null;
};

const MODULE_SOURCES: ReadonlySet<string> = new Set([
  "ImportDeclaration",
  "ExportNamedDeclaration",
  "ExportAllDeclaration",
]);

/**
 * The import build errors of a module (doc-3 sections 2 and 7.4): a
 * server-only module or laroux's server subpaths in the client graph,
 * client-only in the server graph, laroux's internal subpaths in app code,
 * and a dynamic import with a non-literal specifier in the rsc or ssr graph,
 * which a self-contained dist cannot load.
 */
export const checkModuleImports = (
  source: SourceModule,
  options: ImportCheckOptions,
): readonly errors.TransformError[] => {
  const found: errors.TransformError[] = [];

  const check = (node: AstNode | null, at: number): void => {
    const specifier = ast.staticString(node);

    if (specifier === null) {
      if (options.environment !== "client") {
        found.push(
          new errors.TransformError(
            "NON_LITERAL_DYNAMIC_IMPORT",
            "a dynamic import in a server graph needs a literal specifier, so the build can bundle what it loads",
            source.path,
            at,
          ),
        );
      }

      return;
    }

    const error = checkSource(specifier, at, source.path, options);

    if (error !== null) {
      found.push(error);
    }
  };

  ast.walk(source.program, (node) => {
    if (MODULE_SOURCES.has(node.type)) {
      const from = ast.child(node, "source");

      if (from !== null) {
        check(from, node.start);
      }
    } else if (node.type === "ImportExpression") {
      check(ast.child(node, "source"), node.start);
    }
  });

  return found;
};
