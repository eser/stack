// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as pluginRsc from "@vitejs/plugin-rsc/transforms";
import * as ast from "./ast.ts";
import * as errors from "./errors.ts";
import type { AstNode, SourceModule } from "./types.ts";

/** The module-level directive of a module. */
export type ModuleDirective = "use client" | "use server" | null;

export type ModuleAnalysis = {
  readonly directive: ModuleDirective;
  /** Whether a function inside the module has a "use server" directive. */
  readonly hasInlineServer: boolean;
};

/**
 * Detects a module's directives and fails on the directive build errors of
 * doc-3 section 7.1: both directives, `export *` in a directive module and
 * inline "use server" in a "use client" module. Run it on every module
 * before choosing a transform.
 */
export const analyzeModule = (source: SourceModule): ModuleAnalysis => {
  const { program, path } = source;
  const useClient = pluginRsc.hasDirective(program.body, "use client");
  const useServer = pluginRsc.hasDirective(program.body, "use server");

  if (useClient && useServer) {
    throw new errors.TransformError(
      "BOTH_DIRECTIVES",
      'a module cannot be both "use client" and "use server"',
      path,
      0,
    );
  }

  const directive: ModuleDirective = useClient
    ? "use client"
    : useServer
      ? "use server"
      : null;

  if (directive !== null) {
    const exportAll = program.body.find(
      (node) => node.type === "ExportAllDeclaration",
    );

    if (exportAll !== undefined) {
      throw new errors.TransformError(
        "EXPORT_ALL",
        `\`export *\` is not allowed in a "${directive}" module; export each name`,
        path,
        exportAll.start,
      );
    }
  }

  // The module's own directives are the expressions of its directive
  // statements; every other "use server" literal belongs to a function.
  const topLevel = new Set(
    program.body
      .filter((node) => pluginRsc.isDirective(node as never))
      .map((node) => ast.child(node, "expression")?.start),
  );
  const inline = (
    pluginRsc.findDirectives(
      program as never,
      "use server",
    ) as unknown as readonly AstNode[]
  ).filter((literal) => !topLevel.has(literal.start));

  if (useClient && inline.length > 0) {
    throw new errors.TransformError(
      "INLINE_SERVER_IN_CLIENT",
      'an inline "use server" function cannot live in a "use client" module; move it to a "use server" module',
      path,
      inline[0]?.start ?? 0,
    );
  }

  return { directive, hasInlineServer: inline.length > 0 };
};
