// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Why a transform fails the build. */
export type TransformErrorCode =
  | "BOTH_DIRECTIVES"
  | "EXPORT_ALL"
  | "NOT_A_FUNCTION"
  | "INLINE_SERVER_IN_CLIENT"
  | "NON_LITERAL_OPTION"
  | "DUPLICATE_INLINE_NAME"
  | "SERVER_IMPORT_IN_CLIENT"
  | "CLIENT_ONLY_IN_SERVER"
  | "FRAMEWORK_INTERNAL_IMPORT"
  | "NON_LITERAL_DYNAMIC_IMPORT"
  | "DEFER_CHILD"
  | "DEFER_SLOT"
  | "DEFER_OPTION"
  | "RESERVED_NAME";

/** A build error at an offset of a module. */
export class TransformError extends Error {
  readonly code: TransformErrorCode;
  readonly path: string;
  readonly start: number;

  constructor(
    code: TransformErrorCode,
    message: string,
    path: string,
    start: number,
  ) {
    super(`${path}:${start}: ${message}`);
    this.name = "TransformError";
    this.code = code;
    this.path = path;
    this.start = start;
  }
}

/**
 * Turns the errors plugin-rsc's transforms throw (an Error with `pos`) into
 * TransformErrors; anything else is rethrown.
 */
export const fromPluginError = (error: unknown, path: string): never => {
  if (error instanceof Error) {
    const pos = (error as Error & { pos?: unknown }).pos;
    const start = typeof pos === "number" ? pos : 0;

    if (error.message === "unsupported ExportAllDeclaration") {
      throw new TransformError(
        "EXPORT_ALL",
        "`export *` is not allowed in a directive module; export each name",
        path,
        start,
      );
    }

    if (
      error.message === "unsupported non async function" ||
      error.message.endsWith("doesn't allow non async function")
    ) {
      throw new TransformError(
        "NOT_A_FUNCTION",
        "a server function export must be an async function",
        path,
        start,
      );
    }
  }

  throw error;
};
