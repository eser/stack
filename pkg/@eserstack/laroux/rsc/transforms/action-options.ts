// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as ast from "./ast.ts";
import * as errors from "./errors.ts";
import * as ids from "./ids.ts";
import type { AstNode, ImportBinding, Program } from "./types.ts";

const ACTIONS_MODULE = "@eserstack/laroux/actions";

type OptionRule = {
  readonly values: readonly (string | boolean)[];
  readonly flag?: (value: string | boolean) => number;
};

/**
 * The options the client sees through the id's flags byte. Their values must
 * be literals, because the build reads them (doc-3 section 7.1).
 */
const CLIENT_VISIBLE: Readonly<Record<string, OptionRule>> = {
  concurrency: {
    values: ["serial", "parallel"],
    flag: (value) => (value === "parallel" ? ids.ActionFlags.parallel : 0),
  },
  bound: {
    values: ["plain", "sealed"],
    flag: (value) => (value === "sealed" ? ids.ActionFlags.sealedBound : 0),
  },
  state: { values: [true, false] },
  usesPrevState: { values: [true, false] },
  accept: {
    values: ["json"],
    flag: () => ids.ActionFlags.jsonAccept,
  },
};

const literalOf = (node: AstNode | null): string | boolean | null => {
  if (node === null) {
    return null;
  }

  const value = ast.literalValue(node);

  if (typeof value === "string" || typeof value === "boolean") {
    return value;
  }

  return ast.staticString(node);
};

const helperOf = (
  callee: AstNode | null,
  bindings: ReadonlyMap<string, ImportBinding>,
): "defineAction" | "defineQuery" | null => {
  const binding = ast.bindingOf(callee, bindings);

  if (binding === null || binding.source !== ACTIONS_MODULE) {
    return null;
  }

  return binding.imported === "defineAction" ||
    binding.imported === "defineQuery"
    ? binding.imported
    : null;
};

/**
 * The flags byte of an exported value: 0 unless it is a defineAction or
 * defineQuery call, whose client-visible options set the bits. Throws
 * NON_LITERAL_OPTION when such an option is not a literal of its allowed
 * values or the options object hides its keys behind a spread or a variable.
 */
export const readActionFlags = (
  value: AstNode | null,
  program: Program,
  path: string,
): number => {
  if (value?.type !== "CallExpression") {
    return 0;
  }

  const helper = helperOf(
    ast.child(value, "callee"),
    ast.importBindings(program),
  );

  if (helper === null) {
    return 0;
  }

  let flags = helper === "defineQuery" ? ids.ActionFlags.query : 0;
  const [options, handler] = ast.children(value, "arguments");

  if (options === undefined || handler === undefined) {
    // defineAction(handler): no options.
    return flags;
  }

  if (options.type !== "ObjectExpression" || ast.hasSpread(options)) {
    throw new errors.TransformError(
      "NON_LITERAL_OPTION",
      `the options of ${helper} must be an object literal without spreads, because the build reads its client-visible options`,
      path,
      options.start,
    );
  }

  const read: Record<string, string | boolean> = {};

  for (const [key, rule] of Object.entries(CLIENT_VISIBLE)) {
    const node = ast.propertyValue(options, key);

    if (node === null) {
      continue;
    }

    const literal = literalOf(node);

    if (literal === null || !rule.values.includes(literal)) {
      throw new errors.TransformError(
        "NON_LITERAL_OPTION",
        `${helper} option ${key} must be one of ${rule.values.map((v) => JSON.stringify(v)).join(", ")} as a literal`,
        path,
        node.start,
      );
    }

    read[key] = literal;
    flags |= rule.flag?.(literal) ?? 0;
  }

  if (read["state"] === true) {
    flags |= ids.ActionFlags.state;

    if (read["usesPrevState"] !== true) {
      flags |= ids.ActionFlags.prevStateOpaque;
    }
  }

  return flags;
};

/**
 * The value an export evaluates to when the module declares it: the
 * initializer of a top-level `const`, `let` or `var`, or the function
 * declaration of `name`.
 */
export const localValueOf = (
  program: Program,
  name: string,
): AstNode | null => {
  for (const statement of program.body) {
    const declaration =
      statement.type === "ExportNamedDeclaration"
        ? ast.child(statement, "declaration")
        : statement;

    if (declaration === null) {
      continue;
    }

    if (
      declaration.type === "FunctionDeclaration" &&
      ast.nameOf(ast.child(declaration, "id")) === name
    ) {
      return declaration;
    }

    if (declaration.type === "VariableDeclaration") {
      for (const declarator of ast.children(declaration, "declarations")) {
        const id = ast.child(declarator, "id");

        if (id?.type === "Identifier" && ast.nameOf(id) === name) {
          return ast.child(declarator, "init");
        }
      }
    }
  }

  return null;
};
