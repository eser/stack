// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * An ESTree node with source offsets, as rolldown's parser returns it. The
 * transforms read nodes through the helpers in ast.ts, so they accept any
 * ESTree parser that sets `start` and `end`.
 */
export type AstNode = {
  readonly type: string;
  readonly start: number;
  readonly end: number;
};

/** The root of a parsed module. */
export type Program = AstNode & {
  readonly type: "Program";
  readonly body: readonly AstNode[];
};

/**
 * A module to transform: its code with TypeScript and JSX already lowered,
 * the program parsed from that code, and its absolute file path.
 */
export type SourceModule = {
  readonly code: string;
  readonly program: Program;
  readonly path: string;
};

/** What the id of a module or export is derived from. */
export type IdContext = {
  /** The id salt (resolveIdSalt). */
  readonly salt: string;
  /** The app root; ids hash paths relative to it. */
  readonly root: string;
};

/** A named import of a runtime function the generated code calls. */
export type RuntimeImport = {
  readonly module: string;
  readonly name: string;
};

/** A local name bound by an import declaration. */
export type ImportBinding = {
  readonly source: string;
  /** The imported name, `"default"`, or `"*"` for a namespace import. */
  readonly imported: string;
};

/** Something the build reports without failing. */
export type TransformWarning = {
  readonly code: "ANONYMOUS_INLINE_ID" | "ISLAND_ALIAS_UNRESOLVED";
  readonly message: string;
  readonly path: string;
  readonly start: number;
};

/** A server function the rsc graph registers. */
export type ServerReference = {
  readonly id: string;
  /** The export the reference table loads. */
  readonly exportName: string;
  /** The name the id hashes: the export name, or `$$inline:<export>:<name>`. */
  readonly idName: string;
  readonly flags: number;
  readonly inline: boolean;
};
