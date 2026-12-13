// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The request guard of laroux's endpoints (doc-3 section 5): the decision
 * tables per endpoint kind, and the guard dispatch takes. Dependency-free,
 * so laroux-server's runtime calls it too.
 *
 * @module
 */

export {
  createActionGuard,
  guardActionRequest,
  headerlessLogLine,
} from "./guard.ts";
export type {
  ActionGuardOptions,
  GuardDecision,
  GuardKind,
  GuardOptions,
  GuardPolicy,
  GuardReason,
} from "./guard.ts";
