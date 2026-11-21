// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import type { AstNode, ImportBinding, Program } from "./types.ts";

/** A replacement of `code.slice(start, end)`; an insertion has start === end. */
export type Edit = {
  readonly start: number;
  readonly end: number;
  readonly text: string;
};

const JSX_RUNTIMES: ReadonlySet<string> = new Set([
  "react/jsx-runtime",
  "react/jsx-dev-runtime",
]);

const JSX_FUNCTIONS: ReadonlySet<string> = new Set(["jsx", "jsxs", "jsxDEV"]);

export const isNode = (value: unknown): value is AstNode =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { type?: unknown }).type === "string" &&
  typeof (value as { start?: unknown }).start === "number";

const field = (node: AstNode, key: string): unknown =>
  (node as unknown as Record<string, unknown>)[key];

/** The node in `key`, or null. */
export const child = (node: AstNode, key: string): AstNode | null => {
  const value = field(node, key);

  return isNode(value) ? value : null;
};

/** The nodes in the array `key`; holes and non-nodes are left out. */
export const children = (node: AstNode, key: string): AstNode[] => {
  const value = field(node, key);

  return Array.isArray(value) ? value.filter(isNode) : [];
};

/** The array `key` with holes kept as null. */
export const elements = (node: AstNode, key: string): (AstNode | null)[] => {
  const value = field(node, key);

  return Array.isArray(value)
    ? value.map((item) => (isNode(item) ? item : null))
    : [];
};

/** The string in `key`, or null. */
export const text = (node: AstNode, key: string): string | null => {
  const value = field(node, key);

  return typeof value === "string" ? value : null;
};

export const flag = (node: AstNode, key: string): boolean =>
  field(node, key) === true;

/** A Literal's value. */
export const literalValue = (node: AstNode): unknown =>
  node.type === "Literal" ? field(node, "value") : undefined;

/** The string of a string Literal or an expression-free template, or null. */
export const staticString = (node: AstNode | null): string | null => {
  if (node === null) {
    return null;
  }

  if (node.type === "Literal") {
    const value = literalValue(node);

    return typeof value === "string" ? value : null;
  }

  if (
    node.type === "TemplateLiteral" &&
    children(node, "expressions").length === 0
  ) {
    const quasi = children(node, "quasis")[0];
    const value = quasi === undefined ? null : field(quasi, "value");

    if (typeof value === "object" && value !== null) {
      const cooked = (value as { cooked?: unknown }).cooked;

      return typeof cooked === "string" ? cooked : null;
    }
  }

  return null;
};

/** An identifier's name, or a string Literal's value, or null. */
export const nameOf = (node: AstNode | null): string | null => {
  if (node === null) {
    return null;
  }

  if (node.type === "Identifier") {
    return text(node, "name");
  }

  return staticString(node);
};

/** Calls visit on every node under node, parents first. */
export const walk = (node: AstNode, visit: (node: AstNode) => void): void => {
  visit(node);

  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (isNode(item)) {
          walk(item, visit);
        }
      }
    } else if (isNode(value)) {
      walk(value, visit);
    }
  }
};

/** The local names bound by the module's import declarations. */
export const importBindings = (
  program: Program,
): ReadonlyMap<string, ImportBinding> => {
  const bindings = new Map<string, ImportBinding>();

  for (const statement of program.body) {
    if (statement.type !== "ImportDeclaration") {
      continue;
    }

    const source = staticString(child(statement, "source"));

    if (source === null) {
      continue;
    }

    for (const specifier of children(statement, "specifiers")) {
      const local = nameOf(child(specifier, "local"));

      if (local === null) {
        continue;
      }

      const imported =
        specifier.type === "ImportDefaultSpecifier"
          ? "default"
          : specifier.type === "ImportNamespaceSpecifier"
            ? "*"
            : nameOf(child(specifier, "imported"));

      if (imported !== null) {
        bindings.set(local, { source, imported });
      }
    }
  }

  return bindings;
};

/**
 * What an expression names through the imports: an imported identifier, or
 * a member of a namespace import (`ns.Island`).
 */
export const bindingOf = (
  node: AstNode | null,
  bindings: ReadonlyMap<string, ImportBinding>,
): ImportBinding | null => {
  if (node === null) {
    return null;
  }

  if (node.type === "Identifier") {
    const name = text(node, "name");

    return name === null ? null : (bindings.get(name) ?? null);
  }

  if (node.type === "MemberExpression" && !flag(node, "computed")) {
    const object = child(node, "object");
    const property = nameOf(child(node, "property"));
    const namespace =
      object?.type === "Identifier"
        ? bindings.get(text(object, "name") ?? "")
        : undefined;

    if (namespace?.imported === "*" && property !== null) {
      return { source: namespace.source, imported: property };
    }
  }

  return null;
};

/** The local names of jsx, jsxs and jsxDEV from React's JSX runtimes. */
export const jsxFunctions = (
  bindings: ReadonlyMap<string, ImportBinding>,
): ReadonlySet<string> => {
  const names = new Set<string>();

  for (const [local, binding] of bindings) {
    if (
      JSX_RUNTIMES.has(binding.source) &&
      JSX_FUNCTIONS.has(binding.imported)
    ) {
      names.add(local);
    }
  }

  return names;
};

/** Whether node is a call of one of the JSX functions. */
export const isJsxCall = (
  node: AstNode | null,
  jsx: ReadonlySet<string>,
): boolean => {
  if (node?.type !== "CallExpression") {
    return false;
  }

  const callee = child(node, "callee");

  return callee?.type === "Identifier" && jsx.has(text(callee, "name") ?? "");
};

/** The value of a non-computed `key` property of an object expression. */
export const propertyValue = (object: AstNode, key: string): AstNode | null => {
  for (const property of children(object, "properties")) {
    if (
      property.type === "Property" &&
      !flag(property, "computed") &&
      nameOf(child(property, "key")) === key
    ) {
      return child(property, "value");
    }
  }

  return null;
};

/** Whether an object expression has a spread, which hides its keys. */
export const hasSpread = (object: AstNode): boolean =>
  children(object, "properties").some((p) => p.type === "SpreadElement");

/** The top-level statement that contains offset, or null. */
export const topLevelAt = (program: Program, offset: number): AstNode | null =>
  program.body.find((node) => node.start <= offset && offset < node.end) ??
  null;

/** Applies non-overlapping edits. */
export const applyEdits = (code: string, edits: readonly Edit[]): string => {
  const sorted = [...edits].sort((a, b) => a.start - b.start || a.end - b.end);
  let out = "";
  let at = 0;

  for (const edit of sorted) {
    if (edit.start < at) {
      throw new RangeError(`overlapping edits at ${edit.start}`);
    }

    out += code.slice(at, edit.start) + edit.text;
    at = edit.end;
  }

  return out + code.slice(at);
};
