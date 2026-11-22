// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The RSC runtime core of laroux R1 (doc-3 sections 3, 4.2, 4.4, 6 and 7):
 * the server reference table, action dispatch, the response envelope, the
 * keyring, sealing, the request store, the host port types and the startup
 * checks. Framework-internal: the generated rsc entry imports it, apps do
 * not. The Flight server comes from `/rsc/flight-node` or `/rsc/flight-edge`, so this
 * entry loads without the `react-server` condition. Experimental until
 * laroux R1 ships.
 *
 * @module
 */

export {
  ACTION_META,
  actionMetaOf,
  attachActionMeta,
  runMiddleware,
} from "./action-meta.ts";
export type {
  ActionLimits,
  ActionMeta,
  Middleware,
  MiddlewareArgs,
  MiddlewareContext,
  MiddlewareRun,
} from "./action-meta.ts";
export { decodeBase64, decodeBase64Url, encodeBase64Url } from "./base64url.ts";
export { checkForm, countedBody, DEFAULT_LIMITS, readBody } from "./body.ts";
export type { BodyLimits } from "./body.ts";
export {
  createRegister,
  createRscRuntime,
  formActionId,
  OPAQUE_PREV_STATE,
} from "./dispatch.ts";
export type {
  ActionGuard,
  ActionGuardKind,
  BindingManifest,
  DispatchContext,
  FormPostResult,
  OnActionHook,
  RouteMatch,
  RscRuntime,
  RscRuntimeOptions,
} from "./dispatch.ts";
export {
  ACTION_ERROR,
  CONTROL_SIGNAL,
  controlSignalOf,
  createControlSignal,
  createEnvelope,
  isExpectedActionError,
  serializeActionError,
} from "./envelope.ts";
export type {
  ActionEnvelope,
  ActionOutcome,
  ControlSignal,
  ControlSignalError,
  EnvelopeParts,
  ExpectedActionError,
  Invalidation,
  SerializedActionError,
} from "./envelope.ts";
export {
  KeyringError,
  RejectError,
  SealError,
  StartupError,
  STATUS_CODES,
} from "./errors.ts";
export type { RejectCode, RejectStatus, SealFailure } from "./errors.ts";
export { SERVER_REFERENCE_TAG } from "./flight.ts";
export type {
  DecodedAction,
  FlightDecodeOptions,
  FlightRenderOptions,
  FlightServer,
} from "./flight.ts";
export { buildHeaderOf } from "./host.ts";
export type {
  CacheProvider,
  HostContext,
  RateLimiter,
  RateLimitResult,
  SessionDriver,
} from "./host.ts";
export {
  createKeyring,
  isKid,
  KEYRING_ENV,
  keyringFromEnv,
  parseKeys,
  SECRET_KID,
} from "./keyring.ts";
export type { KeyPurpose, Keyring, KeyringEnvOptions } from "./keyring.ts";
export {
  createReferenceTable,
  createServerManifest,
  createServerRequire,
  isWellFormedId,
  loadServerChunk,
  lookupReference,
} from "./reference-table.ts";
export type {
  HandlerWrapper,
  ReferenceTable,
  ServerManifestEntry,
  ServerReferenceEntry,
} from "./reference-table.ts";
export {
  createRequestState,
  currentRequest,
  recordEffect,
  registerRequestStore,
  requestStoreKey,
  requestStoreOf,
} from "./request-store.ts";
export type {
  ActionResult,
  RequestEffect,
  RequestEffects,
  RequestEnvironment,
  RequestScope,
  RequestState,
  RequestStateInit,
  RequestStore,
} from "./request-store.ts";
export {
  FLIGHT_CSP,
  flightHeaders,
  isSafeFormResponse,
  rawActionResponse,
  rejectResponse,
  staleFormResponse,
} from "./responses.ts";
export type { FlightResponseKind } from "./responses.ts";
export {
  DEFAULT_SEAL_TTL_MS,
  sealExpiry,
  sealText,
  signBytes,
  unsealText,
  verifyBytes,
} from "./seal.ts";
export type { MacOptions, SealOptions, UnsealOptions } from "./seal.ts";
export { openedSeal, sealBound, unsealBound } from "./sealed-bound.ts";
export type { OpenedSeal } from "./sealed-bound.ts";
export {
  assertKeyringReady,
  assertReactVersions,
  meetsFloor,
  parseBuildKeys,
  REACT_VERSION_FLOOR,
  readFlightVersion,
} from "./startup.ts";
export type { KeyringReadiness, ReactVersions } from "./startup.ts";
