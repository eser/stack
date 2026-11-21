// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as pluginRsc from "@vitejs/plugin-rsc/transforms";
import * as actionOptions from "./action-options.ts";
import * as ast from "./ast.ts";
import * as ids from "./ids.ts";
import type {
  AstNode,
  IdContext,
  ServerReference,
  SourceModule,
} from "./types.ts";

type ScannedExport = {
  readonly exportName: string;
  readonly localName?: string;
  readonly meta: { readonly valueNode?: unknown };
};

type ExportGroup = {
  readonly type: string;
  readonly kind?: string;
  readonly localName?: string;
  readonly node: AstNode;
  readonly export?: ScannedExport;
  readonly exports?: readonly ScannedExport[];
  readonly declarators?: readonly {
    readonly exports: readonly ScannedExport[];
  }[];
  readonly meta?: { readonly valueNode?: unknown };
};

/**
 * Each export name of a module with the node it evaluates to when the
 * module declares it, or null for a re-export from another module.
 */
export const exportValues = (
  source: SourceModule,
): ReadonlyMap<string, AstNode | null> => {
  const values = new Map<string, AstNode | null>();
  const groups = pluginRsc.scanModuleExports(
    source.program as never,
  ) as unknown as readonly ExportGroup[];
  const nodeOf = (value: unknown): AstNode | null =>
    ast.isNode(value) ? value : null;

  for (const group of groups) {
    switch (group.type) {
      case "declaration":
        if (group.export !== undefined) {
          values.set(
            group.export.exportName,
            nodeOf(group.export.meta.valueNode),
          );
        }
        break;
      case "variable-declaration":
        for (const declarator of group.declarators ?? []) {
          for (const entry of declarator.exports) {
            values.set(entry.exportName, nodeOf(entry.meta.valueNode));
          }
        }
        break;
      case "specifiers": {
        const reexport = ast.child(group.node, "source") !== null;

        for (const entry of group.exports ?? []) {
          values.set(
            entry.exportName,
            reexport || entry.localName === undefined
              ? null
              : actionOptions.localValueOf(source.program, entry.localName),
          );
        }
        break;
      }
      case "default":
        values.set(
          "default",
          group.kind === "identifier" && group.localName !== undefined
            ? actionOptions.localValueOf(source.program, group.localName)
            : nodeOf(group.meta?.valueNode),
        );
        break;
      default:
        break;
    }
  }

  return values;
};

/**
 * The server references of a "use server" module: one per export, with the
 * flags its defineAction or defineQuery options set. The rsc graph and the
 * client stubs derive the same ids from it.
 */
export const serverReferencesOf = async (
  source: SourceModule,
  context: IdContext,
): Promise<ServerReference[]> => {
  const path = ids.idPathOf(source.path, context.root);

  return await Promise.all(
    [...exportValues(source)].map(async ([exportName, value]) => {
      const flags = actionOptions.readActionFlags(
        value,
        source.program,
        source.path,
      );
      const id = await ids.deriveId({
        kind: "action",
        salt: context.salt,
        path,
        exportName,
        flags,
      });

      return { id, exportName, idName: exportName, flags, inline: false };
    }),
  );
};
