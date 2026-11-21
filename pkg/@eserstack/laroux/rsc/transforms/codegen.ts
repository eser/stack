// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as errors from "./errors.ts";
import type { RuntimeImport, SourceModule } from "./types.ts";

/** The prefix of every name the transforms generate. */
export const RESERVED_PREFIX = "$$laroux_";

/** Fails when user code already uses a generated name. */
export const assertNoReservedNames = (source: SourceModule): void => {
  const at = source.code.indexOf(RESERVED_PREFIX);

  if (at !== -1) {
    throw new errors.TransformError(
      "RESERVED_NAME",
      `names starting with ${RESERVED_PREFIX} are reserved for laroux's generated code`,
      source.path,
      at,
    );
  }
};

/** Import lines that bind each runtime function to its local name. */
export const runtimeImports = (
  imports: readonly (readonly [local: string, runtime: RuntimeImport])[],
): string =>
  imports
    .map(
      ([local, runtime]) =>
        `import { ${runtime.name} as ${local} } from ${JSON.stringify(runtime.module)};\n`,
    )
    .join("");

/** A JavaScript string literal. */
export const quote = (value: string): string => JSON.stringify(value);

/**
 * The offset after the module's directive prologue, where generated imports
 * go so a "use client" directive stays first.
 */
export const afterDirectives = (source: SourceModule): number => {
  let at = 0;

  for (const statement of source.program.body) {
    if (
      statement.type !== "ExpressionStatement" ||
      !("directive" in statement)
    ) {
      break;
    }

    at = statement.end;
  }

  return at;
};
