// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as pluginRsc from "@vitejs/plugin-rsc/transforms";
import * as analyze from "./analyze.ts";
import * as codegen from "./codegen.ts";
import * as errors from "./errors.ts";
import * as exports from "./exports.ts";
import type {
  IdContext,
  RuntimeImport,
  ServerReference,
  SourceModule,
} from "./types.ts";

const REGISTER = "$$laroux_register";
const CREATE = "$$laroux_create_server_reference";
const CALL = "$$laroux_call_server";

export type ServerModuleOptions = {
  readonly ids: IdContext;
  /** `register(fn, id)`: adds a server function to the reference table. */
  readonly register: RuntimeImport;
};

export type ServerFunctionsResult = {
  readonly code: string;
  readonly references: readonly ServerReference[];
};

/** Looks up the id of an export the scan found. */
const idLookup = (
  references: readonly ServerReference[],
): ((name: string) => string) => {
  const byName = new Map(
    references.map((reference) => [reference.exportName, reference.id]),
  );

  return (name) => {
    const id = byName.get(name);

    if (id === undefined) {
      throw new Error(
        `laroux: export ${name} was not found by the export scan`,
      );
    }

    return id;
  };
};

/**
 * The rsc graph's form of a "use server" module: every export is registered
 * with its id, and the module keeps its code. Returns null for a module
 * without the directive.
 */
export const transformServerModule = async (
  source: SourceModule,
  options: ServerModuleOptions,
): Promise<ServerFunctionsResult | null> => {
  if (analyze.analyzeModule(source).directive !== "use server") {
    return null;
  }

  codegen.assertNoReservedNames(source);

  const references = await exports.serverReferencesOf(source, options.ids);
  const idOf = idLookup(references);
  let output: string;

  try {
    output = pluginRsc
      .transformServerActionServer(source.code, source.program as never, {
        rejectNonAsyncFunction: true,
        runtime: (value: string, name: string) =>
          `${REGISTER}(${value}, ${codegen.quote(idOf(name))})`,
      })
      .output.toString();
  } catch (error) {
    return errors.fromPluginError(error, source.path);
  }

  return {
    code: codegen.runtimeImports([[REGISTER, options.register]]) + output,
    references,
  };
};

export type ServerStubOptions = {
  readonly ids: IdContext;
  /** react-server-dom-webpack's `createServerReference`. */
  readonly createServerReference: RuntimeImport;
  /**
   * The browser's `callServer`. Leave it out for the ssr graph, where a
   * stub throws when called during server rendering.
   */
  readonly callServer?: RuntimeImport;
};

/**
 * The client and ssr graphs' form of a "use server" module: each export
 * becomes `createServerReference(id, callServer)` with the id the rsc graph
 * registers. Returns null for a module without the directive.
 */
export const transformServerReferenceStubs = async (
  source: SourceModule,
  options: ServerStubOptions,
): Promise<ServerFunctionsResult | null> => {
  if (analyze.analyzeModule(source).directive !== "use server") {
    return null;
  }

  codegen.assertNoReservedNames(source);

  const references = await exports.serverReferencesOf(source, options.ids);
  const idOf = idLookup(references);
  const caller =
    options.callServer === undefined
      ? `() => { throw new Error("laroux: a server function was called during server rendering"); }`
      : CALL;
  let output: string;

  try {
    const result = pluginRsc.transformDirectiveProxyExport(
      source.program as never,
      {
        directive: "use server",
        code: source.code,
        rejectNonAsyncFunction: true,
        runtime: (name: string) =>
          `${CREATE}(${codegen.quote(idOf(name))}, ${caller})`,
      },
    );

    output = result?.output.toString() ?? "";
  } catch (error) {
    return errors.fromPluginError(error, source.path);
  }

  const imports: [string, RuntimeImport][] = [
    [CREATE, options.createServerReference],
  ];

  if (options.callServer !== undefined) {
    imports.push([CALL, options.callServer]);
  }

  return { code: codegen.runtimeImports(imports) + output, references };
};
