// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as ast from "./ast.ts";
import * as clientReferences from "./client-references.ts";
import * as codegen from "./codegen.ts";
import * as ids from "./ids.ts";
import type {
  AstNode,
  IdContext,
  ImportBinding,
  SourceModule,
  TransformWarning,
} from "./types.ts";

/**
 * Where an imported component is defined, following barrels and package
 * exports: a "use client" module, a server module, or null when it cannot be
 * resolved.
 */
export type DirectiveResolution =
  | {
      readonly kind: "client";
      readonly path: string;
      readonly exportName: string;
    }
  | {
      readonly kind: "server";
      readonly path: string;
      readonly exportName: string;
    }
  | null;

/** Resolves `importedName` of `source` as imported by `importer`. */
export type ResolveDirective = (
  source: string,
  importer: string,
  importedName: string,
) => Promise<DirectiveResolution>;

/** How an element type takes part in island code deferral. */
export type IslandComponentKind = "island" | "client-only" | null;

/** laroux's Island and ClientOnly from `/client`. */
export const larouxIslandComponents = (
  binding: ImportBinding,
): IslandComponentKind => {
  if (binding.source !== "@eserstack/laroux/client") {
    return null;
  }

  if (binding.imported === "Island") {
    return "island";
  }

  return binding.imported === "ClientOnly" ? "client-only" : null;
};

/** laroux's `load` strategy from `/islands`. */
export const larouxLoadStrategy = (binding: ImportBinding): boolean =>
  binding.source === "@eserstack/laroux/islands" && binding.imported === "load";

export type IslandAliasOptions = {
  readonly ids: IdContext;
  readonly resolveDirective: ResolveDirective;
  /** The module id an alias import names for a "use client" module path. */
  readonly aliasSpecifier: (path: string) => string;
  /** `islands.defaultStrategy` is `load` (the default), for an Island without `when`. */
  readonly defaultStrategyIsLoad: boolean;
  /** Defaults to larouxIslandComponents. */
  readonly islandComponent?: (binding: ImportBinding) => IslandComponentKind;
  /** Defaults to larouxLoadStrategy. */
  readonly isLoadStrategy?: (binding: ImportBinding) => boolean;
};

/** A deferred client reference: the browser holds `aliasId` until a gate opens. */
export type IslandAlias = {
  readonly aliasId: string;
  readonly refId: string;
  /** The absolute path of the "use client" module. */
  readonly path: string;
  readonly exportName: string;
};

export type IslandAliasResult = {
  readonly code: string;
  readonly aliases: readonly IslandAlias[];
  readonly warnings: readonly TransformWarning[];
};

/** The prop that carries an Island's alias ids to its runtime. */
export const ALIASES_PROP = "$$larouxAliases";

const ALIAS_LOCAL = "$$laroux_alias_";

/** The element children of a JSX call's props: one value or an array. */
const childrenOf = (props: AstNode): AstNode[] => {
  const value = ast.propertyValue(props, "children");

  if (value === null) {
    return [];
  }

  return value.type === "ArrayExpression"
    ? ast.children(value, "elements")
    : [value];
};

type Candidate = { readonly tag: AstNode; readonly binding: ImportBinding };

/** Whether an Island's `when` is statically `load()` (or absent with a load default). */
const isStaticLoad = (
  props: AstNode,
  bindings: ReadonlyMap<string, ImportBinding>,
  defaultIsLoad: boolean,
  isLoadStrategy: (binding: ImportBinding) => boolean,
): boolean => {
  const when = ast.propertyValue(props, "when");

  if (when === null) {
    return defaultIsLoad;
  }

  if (
    when.type !== "CallExpression" ||
    ast.children(when, "arguments").length > 0
  ) {
    return false;
  }

  const callee = ast.bindingOf(ast.child(when, "callee"), bindings);

  return callee !== null && isLoadStrategy(callee);
};

/**
 * Transform (i) of doc-3 section 8.2: the direct client children of an
 * Island whose `when` is not statically `load()`, and of every ClientOnly,
 * become alias references `<ref>~d`, imported from aliasSpecifier(path), and
 * the Island gets their ids in ALIASES_PROP. A child that is not imported,
 * resolves to a server module, or is passed as a prop value is left alone; a
 * child that cannot be resolved loads eagerly with an
 * ISLAND_ALIAS_UNRESOLVED warning. Runs on lowered JSX (`jsx(Island,
 * {...})`). Returns null when nothing changes.
 */
export const transformIslandAliases = async (
  source: SourceModule,
  options: IslandAliasOptions,
): Promise<IslandAliasResult | null> => {
  const bindings = ast.importBindings(source.program);
  const jsx = ast.jsxFunctions(bindings);

  if (jsx.size === 0) {
    return null;
  }

  codegen.assertNoReservedNames(source);

  const islandComponent = options.islandComponent ?? larouxIslandComponents;
  const isLoadStrategy = options.isLoadStrategy ?? larouxLoadStrategy;
  const calls: AstNode[] = [];

  ast.walk(source.program, (node) => {
    if (ast.isJsxCall(node, jsx)) {
      calls.push(node);
    }
  });

  const edits: ast.Edit[] = [];
  const imports: string[] = [];
  const aliases: IslandAlias[] = [];
  const warnings: TransformWarning[] = [];
  const locals = new Map<string, string>();

  // Find the deferred islands and their imported children first, so the
  // resolutions and ids run concurrently.
  const islands: { props: AstNode; children: Candidate[] }[] = [];

  for (const call of calls) {
    const [tag, props] = ast.children(call, "arguments");
    const tagBinding = ast.bindingOf(tag ?? null, bindings);
    const kind = tagBinding === null ? null : islandComponent(tagBinding);

    if (kind === null || props?.type !== "ObjectExpression") {
      continue;
    }

    if (
      kind === "island" &&
      isStaticLoad(
        props,
        bindings,
        options.defaultStrategyIsLoad,
        isLoadStrategy,
      )
    ) {
      continue;
    }

    const candidates: Candidate[] = [];

    for (const element of childrenOf(props)) {
      if (!ast.isJsxCall(element, jsx)) {
        continue;
      }

      const childTag = ast.children(element, "arguments")[0] ?? null;
      const binding = ast.bindingOf(childTag, bindings);

      if (childTag !== null && binding !== null && binding.imported !== "*") {
        candidates.push({ tag: childTag, binding });
      }
    }

    islands.push({ props, children: candidates });
  }

  const resolvedByIsland = await Promise.all(
    islands.map(
      async (island) =>
        await Promise.all(
          island.children.map(async (candidate) => {
            const resolution = await options.resolveDirective(
              candidate.binding.source,
              source.path,
              candidate.binding.imported,
            );
            const refId =
              resolution?.kind === "client"
                ? await clientReferences.clientReferenceId(
                    resolution.path,
                    options.ids,
                  )
                : null;

            return { candidate, resolution, refId };
          }),
        ),
    ),
  );

  for (const [index, island] of islands.entries()) {
    const aliasIds: string[] = [];

    for (const { candidate, resolution, refId } of resolvedByIsland[index] ??
      []) {
      if (resolution === null) {
        warnings.push({
          code: "ISLAND_ALIAS_UNRESOLVED",
          message: `could not resolve ${candidate.binding.imported} from ${candidate.binding.source}; it loads with the page instead of with its island`,
          path: source.path,
          start: candidate.tag.start,
        });
        continue;
      }

      if (resolution.kind !== "client" || refId === null) {
        continue;
      }

      const aliasId = ids.aliasIdOf(refId);
      const key = `${resolution.path}\0${resolution.exportName}`;
      let local = locals.get(key);

      if (local === undefined) {
        local = `${ALIAS_LOCAL}${locals.size}`;
        locals.set(key, local);
        imports.push(
          `import { ${resolution.exportName} as ${local} } from ${codegen.quote(options.aliasSpecifier(resolution.path))};\n`,
        );
        aliases.push({
          aliasId,
          refId,
          path: resolution.path,
          exportName: resolution.exportName,
        });
      }

      edits.push({
        start: candidate.tag.start,
        end: candidate.tag.end,
        text: local,
      });

      if (!aliasIds.includes(aliasId)) {
        aliasIds.push(aliasId);
      }
    }

    if (aliasIds.length > 0) {
      edits.push({
        start: island.props.start + 1,
        end: island.props.start + 1,
        text: ` ${ALIASES_PROP}: ${JSON.stringify(aliasIds)},`,
      });
    }
  }

  if (edits.length === 0) {
    return warnings.length === 0
      ? null
      : { code: source.code, aliases, warnings };
  }

  const at = codegen.afterDirectives(source);

  edits.push({
    start: at,
    end: at,
    text: `${at === 0 ? "" : "\n"}${imports.join("")}`,
  });

  return { code: ast.applyEdits(source.code, edits), aliases, warnings };
};
