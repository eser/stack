// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as pluginRsc from "@vitejs/plugin-rsc/transforms";
import * as analyze from "./analyze.ts";
import * as codegen from "./codegen.ts";
import * as errors from "./errors.ts";
import * as ids from "./ids.ts";
import type { IdContext, RuntimeImport, SourceModule } from "./types.ts";

const REFERENCE = "$$laroux_client_reference";

/** A "use client" module as the client manifest lists it. */
export type ClientReference = {
  readonly refId: string;
  /** The id path the reference id hashes. */
  readonly path: string;
  readonly exportNames: readonly string[];
};

export type ClientModuleOptions = {
  readonly ids: IdContext;
  /** `clientReference(refId, exportName)`: a client reference proxy. */
  readonly clientReference: RuntimeImport;
};

export type ClientModuleResult = {
  readonly code: string;
  readonly reference: ClientReference;
};

/** The reference id of a "use client" module, the same in every graph. */
export const clientReferenceId = async (
  file: string,
  context: IdContext,
): Promise<string> =>
  await ids.deriveId({
    kind: "client",
    salt: context.salt,
    path: ids.idPathOf(file, context.root),
    exportName: "*",
  });

/**
 * The rsc graph's form of a "use client" module: each export becomes a
 * client reference proxy. Type-only exports are gone once TypeScript is
 * lowered; renamed, destructured and re-exported names keep their exported
 * names. Returns null for a module without the directive.
 */
export const transformClientModule = async (
  source: SourceModule,
  options: ClientModuleOptions,
): Promise<ClientModuleResult | null> => {
  if (analyze.analyzeModule(source).directive !== "use client") {
    return null;
  }

  codegen.assertNoReservedNames(source);

  const refId = await clientReferenceId(source.path, options.ids);
  let result:
    | { exportNames: string[]; output: { toString(): string } }
    | undefined;

  try {
    result = pluginRsc.transformDirectiveProxyExport(source.program as never, {
      directive: "use client",
      code: source.code,
      runtime: (name: string) =>
        `${REFERENCE}(${codegen.quote(refId)}, ${codegen.quote(name)})`,
    });
  } catch (error) {
    return errors.fromPluginError(error, source.path);
  }

  return {
    code:
      codegen.runtimeImports([[REFERENCE, options.clientReference]]) +
      (result?.output.toString() ?? ""),
    reference: {
      refId,
      path: ids.idPathOf(source.path, options.ids.root),
      exportNames: result?.exportNames ?? [],
    },
  };
};
