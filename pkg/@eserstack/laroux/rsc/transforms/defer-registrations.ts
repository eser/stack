// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as ast from "./ast.ts";
import * as codegen from "./codegen.ts";
import * as errors from "./errors.ts";
import * as ids from "./ids.ts";
import type * as islandAliases from "./island-aliases.ts";
import type {
  AstNode,
  IdContext,
  ImportBinding,
  SourceModule,
} from "./types.ts";

/** laroux's Defer from `/rsc/server`. */
export const larouxDeferComponent = (binding: ImportBinding): boolean =>
  binding.source === "@eserstack/laroux/rsc/server" &&
  binding.imported === "Defer";

export type DeferRegistrationOptions = {
  readonly ids: IdContext;
  readonly resolveDirective: islandAliases.ResolveDirective;
  /** The route segment that owns the module's Defers, or null when it is not a segment. */
  readonly segment: string | null;
  /** Defaults to larouxDeferComponent. */
  readonly isDeferComponent?: (binding: ImportBinding) => boolean;
};

/** A server island the island endpoint renders. */
export type DeferRegistration = {
  readonly islandId: string;
  /** The absolute path of the module that exports the child component. */
  readonly path: string;
  readonly exportName: string;
  /** The module that renders the Defer. */
  readonly importer: string;
  readonly segment: string | null;
  /** The search params the island may read, as declared. */
  readonly searchParams: readonly string[];
};

export type DeferRegistrationResult = {
  readonly code: string;
  readonly registrations: readonly DeferRegistration[];
};

/** The prop that carries a Defer's island id to its runtime. */
export const ISLAND_ID_PROP = "$$larouxIslandId";

const LITERAL_OPTIONS: Readonly<Record<string, readonly string[]>> = {
  mode: ["auto", "stream", "fetch"],
  props: ["signed", "sealed"],
  bind: ["segment", "page"],
};

function fail(
  code: "DEFER_CHILD" | "DEFER_SLOT" | "DEFER_OPTION",
  message: string,
  path: string,
  start: number,
): never {
  throw new errors.TransformError(code, message, path, start);
}

const readSearchParams = (props: AstNode, path: string): string[] => {
  const value = ast.propertyValue(props, "searchParams");

  if (value === null) {
    return [];
  }

  if (value.type !== "ArrayExpression") {
    return fail(
      "DEFER_OPTION",
      "Defer searchParams must be an array of string literals",
      path,
      value.start,
    );
  }

  return ast.elements(value, "elements").map((element) => {
    const name = ast.staticString(element);

    return (
      name ??
      fail(
        "DEFER_OPTION",
        "Defer searchParams must be an array of string literals",
        path,
        element?.start ?? value.start,
      )
    );
  });
};

const checkLiteralOptions = (props: AstNode, path: string): void => {
  for (const [key, allowed] of Object.entries(LITERAL_OPTIONS)) {
    const value = ast.propertyValue(props, key);

    if (value !== null && !allowed.includes(ast.staticString(value) ?? "")) {
      fail(
        "DEFER_OPTION",
        `Defer ${key} must be one of ${allowed.map((v) => JSON.stringify(v)).join(", ")} as a literal`,
        path,
        value.start,
      );
    }
  }
};

const checkNoSlots = (
  element: AstNode,
  jsx: ReadonlySet<string>,
  path: string,
): void => {
  const props = ast.children(element, "arguments")[1];

  if (props === undefined || props.type !== "ObjectExpression") {
    return;
  }

  for (const property of ast.children(props, "properties")) {
    const key = ast.nameOf(ast.child(property, "key"));
    const value = ast.child(property, "value");
    const holdsElement =
      ast.isJsxCall(value, jsx) ||
      (value?.type === "ArrayExpression" &&
        ast
          .children(value, "elements")
          .some((item) => ast.isJsxCall(item, jsx)));

    if (key === "children" || holdsElement) {
      fail(
        "DEFER_SLOT",
        "a Defer child takes no children or element props in R1; pass data as props",
        path,
        property.start,
      );
    }
  }
};

/** The export name of each top-level local the module exports. */
const localExportNames = (
  source: SourceModule,
): ReadonlyMap<string, string> => {
  const names = new Map<string, string>();

  for (const statement of source.program.body) {
    if (statement.type === "ExportNamedDeclaration") {
      const declaration = ast.child(statement, "declaration");

      if (declaration !== null) {
        const own = ast.nameOf(ast.child(declaration, "id"));

        if (own !== null) {
          names.set(own, own);
        }

        for (const declarator of ast.children(declaration, "declarations")) {
          const name = ast.nameOf(ast.child(declarator, "id"));

          if (name !== null) {
            names.set(name, name);
          }
        }
      } else if (ast.child(statement, "source") === null) {
        for (const specifier of ast.children(statement, "specifiers")) {
          const local = ast.nameOf(ast.child(specifier, "local"));
          const exported = ast.nameOf(ast.child(specifier, "exported"));

          if (local !== null && exported !== null) {
            names.set(local, exported);
          }
        }
      }
    } else if (statement.type === "ExportDefaultDeclaration") {
      const declaration = ast.child(statement, "declaration");
      const local =
        declaration?.type === "Identifier"
          ? ast.nameOf(declaration)
          : declaration === null
            ? null
            : ast.nameOf(ast.child(declaration, "id"));

      if (local !== null) {
        names.set(local, "default");
      }
    }
  }

  return names;
};

/**
 * Transform (iii) of doc-3 section 9: each Defer's child is registered as a
 * server island with the segment that owns it and its declared search
 * params, and the Defer gets the island id in ISLAND_ID_PROP. Build errors:
 * a child that is not exactly one element of a module-level server
 * component, children or element props on it, and a non-literal
 * searchParams, mode, props or bind. Runs on lowered JSX. Returns null when
 * the module renders no Defer.
 */
export const transformDeferRegistrations = async (
  source: SourceModule,
  options: DeferRegistrationOptions,
): Promise<DeferRegistrationResult | null> => {
  const bindings = ast.importBindings(source.program);
  const jsx = ast.jsxFunctions(bindings);
  const isDefer = options.isDeferComponent ?? larouxDeferComponent;
  const defers: AstNode[] = [];

  ast.walk(source.program, (node) => {
    if (!ast.isJsxCall(node, jsx)) {
      return;
    }

    const binding = ast.bindingOf(
      ast.children(node, "arguments")[0] ?? null,
      bindings,
    );

    if (binding !== null && isDefer(binding)) {
      defers.push(node);
    }
  });

  if (defers.length === 0) {
    return null;
  }

  codegen.assertNoReservedNames(source);

  const path = source.path;
  const localExports = localExportNames(source);

  const results = await Promise.all(
    defers.map(
      async (
        defer,
      ): Promise<{ registration: DeferRegistration; edit: ast.Edit }> => {
        const props = ast.children(defer, "arguments")[1];

        if (props?.type !== "ObjectExpression") {
          fail(
            "DEFER_CHILD",
            "a Defer needs one child element",
            path,
            defer.start,
          );
        }

        checkLiteralOptions(props, path);

        const searchParams = readSearchParams(props, path);
        const child = ast.propertyValue(props, "children");

        if (child === null || !ast.isJsxCall(child, jsx)) {
          fail(
            "DEFER_CHILD",
            "a Defer takes exactly one child element",
            path,
            child?.start ?? defer.start,
          );
        }

        checkNoSlots(child, jsx, path);

        const tag = ast.children(child, "arguments")[0] ?? null;
        const binding = ast.bindingOf(tag, bindings);
        let target: { path: string; exportName: string } | null = null;

        if (binding !== null && binding.imported !== "*") {
          const resolved = await options.resolveDirective(
            binding.source,
            path,
            binding.imported,
          );

          if (resolved === null) {
            fail(
              "DEFER_CHILD",
              `could not resolve the Defer child ${binding.imported} from ${binding.source}`,
              path,
              tag?.start ?? child.start,
            );
          } else if (resolved.kind === "client") {
            fail(
              "DEFER_CHILD",
              "a Defer child must be a server component, not a client one",
              path,
              tag?.start ?? child.start,
            );
          } else {
            target = { path: resolved.path, exportName: resolved.exportName };
          }
        } else if (tag?.type === "Identifier") {
          const exportName = localExports.get(ast.nameOf(tag) ?? "");

          if (exportName !== undefined) {
            target = { path, exportName };
          }
        }

        if (target === null) {
          fail(
            "DEFER_CHILD",
            "a Defer child must be an exported module-level server component",
            path,
            tag?.start ?? child.start,
          );
        }

        const islandId = await ids.deriveId({
          kind: "island",
          salt: options.ids.salt,
          path: ids.idPathOf(target.path, options.ids.root),
          exportName: target.exportName,
        });

        return {
          registration: {
            islandId,
            path: target.path,
            exportName: target.exportName,
            importer: path,
            segment: options.segment,
            searchParams,
          },
          edit: {
            start: props.start + 1,
            end: props.start + 1,
            text: ` ${ISLAND_ID_PROP}: ${codegen.quote(islandId)},`,
          },
        };
      },
    ),
  );

  return {
    code: ast.applyEdits(
      source.code,
      results.map((result) => result.edit),
    ),
    registrations: results.map((result) => result.registration),
  };
};
