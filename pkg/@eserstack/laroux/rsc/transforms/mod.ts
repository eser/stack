// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The RSC transforms of laroux R1 (doc-3 sections 6.1, 7.1, 8.2 and 9), on
 * top of @vitejs/plugin-rsc's /transforms. Each one is a pure function of a
 * lowered module and its parsed program, with the resolution and runtime
 * names it needs passed in; laroux-server's native adapter supplies them.
 * Experimental until laroux R1 ships.
 *
 * @module
 */

export { analyzeModule } from "./analyze.ts";
export type { ModuleAnalysis, ModuleDirective } from "./analyze.ts";
export { readActionFlags } from "./action-options.ts";
export {
  clientReferenceId,
  transformClientModule,
} from "./client-references.ts";
export type {
  ClientModuleOptions,
  ClientModuleResult,
  ClientReference,
} from "./client-references.ts";
export {
  ISLAND_ID_PROP,
  larouxDeferComponent,
  transformDeferRegistrations,
} from "./defer-registrations.ts";
export type {
  DeferRegistration,
  DeferRegistrationOptions,
  DeferRegistrationResult,
} from "./defer-registrations.ts";
export { TransformError } from "./errors.ts";
export type { TransformErrorCode } from "./errors.ts";
export {
  ActionFlags,
  aliasIdOf,
  deriveId,
  idPathOf,
  readIdFlags,
  resolveIdSalt,
} from "./ids.ts";
export type { IdInput, IdKind, IdSaltSources } from "./ids.ts";
export { checkModuleImports } from "./import-checks.ts";
export type { GraphEnvironment, ImportCheckOptions } from "./import-checks.ts";
export { transformInlineServerFunctions } from "./inline-server-functions.ts";
export type {
  InlineServerFunctionOptions,
  InlineServerFunctionResult,
} from "./inline-server-functions.ts";
export {
  ALIASES_PROP,
  larouxIslandComponents,
  larouxLoadStrategy,
  transformIslandAliases,
} from "./island-aliases.ts";
export type {
  DirectiveResolution,
  IslandAlias,
  IslandAliasOptions,
  IslandAliasResult,
  IslandComponentKind,
  ResolveDirective,
} from "./island-aliases.ts";
export {
  transformServerModule,
  transformServerReferenceStubs,
} from "./server-functions.ts";
export type {
  ServerFunctionsResult,
  ServerModuleOptions,
  ServerStubOptions,
} from "./server-functions.ts";
export type {
  AstNode,
  IdContext,
  ImportBinding,
  Program,
  RuntimeImport,
  ServerReference,
  SourceModule,
  TransformWarning,
} from "./types.ts";
