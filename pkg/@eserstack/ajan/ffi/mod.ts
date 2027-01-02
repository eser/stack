// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Entry point for the eser-ajan C-shared library on Node.
 *
 * `loadEserAjan()` has one loader order (decision-37): the native library
 * through the built-in `node:ffi` module first; if that cannot load, the WASM
 * build (the wasi-profile reactor, decision-45); if that fails too, an error
 * that names both causes.
 *
 * ## Feature Flags
 *
 * Environment variables switch the two steps off. Set any of these to
 * `"disabled"`:
 *
 * - `ESER_AJAN=disabled`: disable everything; `loadEserAjan()` throws immediately
 * - `ESER_AJAN_NATIVE=disabled`: skip node:ffi and go straight to the WASM build
 * - `ESER_AJAN_WASM=disabled`: disable the WASM fallback; only try node:ffi
 *
 * `ESER_AJAN_POOL_SIZE` sets how many worker threads run the blocking calls
 * of the native library at once (1 to 64, default 8; see offload.ts).
 *
 * Usage:
 * ```ts
 * import * as ffi from "./ffi/mod.ts";
 *
 * const lib = await ffi.loadEserAjan();
 * console.log(lib.handshake.version, lib.backend);
 * const answer = lib.call("formatEncode", { format: "yaml", data: { a: 1 } });
 * const walk = lib.stream("codebaseWalkFilesStream", { dir: "." });
 * for (let file = walk.read(); file !== null; file = walk.read()) {
 *   console.log(file.path);
 * }
 * walk.close();
 * lib.close();
 * ```
 *
 * Every name, its kind and its request and answer types are in the binding
 * table (`bindings.ts`).
 *
 * Programmatic control:
 * ```ts
 * const wasmOnly = await ffi.loadEserAjan({ native: false });
 * const nativeOnly = await ffi.loadEserAjan({ wasm: false });
 * ```
 *
 * `loadEserAjanSync()` loads without awaiting, in the same order and with the
 * same switches, for callers that cannot be async. The two share their opens,
 * so a process opens the library once whichever runs first. Its WASM fallback
 * compiles the module on the calling thread:
 * ```ts
 * const lib = ffi.loadEserAjanSync();
 * lib.call("formatList");
 * lib.close();
 * ```
 *
 * @module
 */

export type {
  AjanStream,
  Backend,
  Envelope,
  FFILibrary,
  Handshake,
  LibraryExtension,
} from "./types.ts";
export {
  AbiMismatchError,
  AjanCallError,
  UnknownFunctionError,
  UnsupportedInWasmError,
} from "./errors.ts";
export { ABI_VERSION } from "./library.ts";
export { BINDINGS, bindingOf } from "./bindings.ts";
export { DEFAULT_POOL_SIZE, MAX_POOL_SIZE } from "./offload.ts";
export type { WorkerStats } from "./offload.ts";
export type {
  AiAnswer,
  BindingName,
  BindingSpec,
  Bindings,
  BridgeAnswer,
  BridgeRequest,
  CallArgs,
  CallBinding,
  CallName,
  CallOptions,
  CallResult,
  CancelEntry,
  ChunkOf,
  ClosedOf,
  EmptyAnswer,
  ErrorAnswer,
  ExitAnswer,
  FileEntryAnswer,
  FunctionCallAnswer,
  FunctionCallRequest,
  FunctionDescriptor,
  FunctionListAnswer,
  HandleAnswer,
  HandleRequest,
  HttpRequestRequest,
  HttpResponseAnswer,
  MaybeAsync,
  ModelRequest,
  OpenedOf,
  RecipesAnswer,
  RequestArgs,
  ReadResult,
  RequestOf,
  ResponseOf,
  SpawnAnswer,
  StreamBinding,
  StreamName,
  Token,
  TokenDefinition,
  TokensAnswer,
  WasmSupport,
} from "./bindings.ts";

import * as reactor from "../wasm/loader-reactor.ts";
import * as wasmResolve from "../wasm/resolve.ts";
import * as backendNode from "./backend-node.ts";
import * as offload from "./offload.ts";
import * as resolve from "./resolve.ts";
import type * as types from "./types.ts";
import type * as bindings from "./bindings.ts";

// ---------------------------------------------------------------------------
// Feature flag helpers
// ---------------------------------------------------------------------------

/**
 * Options for programmatic control of the loader order.
 * Environment variables take precedence: if an env var disables a step, it
 * stays disabled even if `LoadOptions` would enable it.
 */
export interface LoadOptions {
  /** Allow the native library through node:ffi. Default: `true` (unless `ESER_AJAN_NATIVE=disabled`). */
  native?: boolean;
  /** Allow the WASM fallback. Default: `true` (unless `ESER_AJAN_WASM=disabled`). */
  wasm?: boolean;
  /**
   * How many pool workers run the blocking calls of the native library at
   * once: a whole number from 1 to 64. `ESER_AJAN_POOL_SIZE` takes
   * precedence; the default is 8.
   */
  poolSize?: number;
}

/**
 * The pool bound for a load: `ESER_AJAN_POOL_SIZE`, then `options.poolSize`,
 * then {@link offload.DEFAULT_POOL_SIZE}.
 *
 * @throws {RangeError} When the value is not a whole number from 1 to
 *   {@link offload.MAX_POOL_SIZE}
 */
export const resolvePoolSize = (
  envValue: string | undefined,
  optionValue: number | undefined,
): number => {
  const fromEnv = envValue === undefined || envValue === "" ? null : envValue;
  const value =
    fromEnv !== null
      ? Number(fromEnv)
      : (optionValue ?? offload.DEFAULT_POOL_SIZE);

  if (!Number.isInteger(value) || value < 1 || value > offload.MAX_POOL_SIZE) {
    const source =
      fromEnv !== null
        ? `ESER_AJAN_POOL_SIZE=${JSON.stringify(fromEnv)}`
        : `poolSize ${String(optionValue)}`;

    throw new RangeError(
      `eser-ajan: ${source} is not a pool size; set a whole number from 1 to ${offload.MAX_POOL_SIZE}, or leave it unset for ${offload.DEFAULT_POOL_SIZE}`,
    );
  }

  return value;
};

/**
 * Reads an environment variable through `resolve.ts`, which reads Node's
 * process for the loader (see "Process access" there).
 */
const getEnv = (name: string): string | undefined => resolve.getEnvVar(name);

/** Returns `true` when the given env var is set to `"disabled"` (case-insensitive). */
const isDisabledByEnv = (envVar: string): boolean => {
  const value = getEnv(envVar);
  return value !== undefined && value.toLowerCase() === "disabled";
};

/**
 * Emit a diagnostic about the loader order.
 *
 * Off unless ESER_AJAN_DEBUG is set, and on stderr when it is: stdout carries
 * command output, and `eser . commitmsg` documents piping its result to
 * pbcopy, so a diagnostic there would land in the clipboard.
 */
const debugLog = (message: string): void => {
  if (getEnv("ESER_AJAN_DEBUG") === undefined) {
    return;
  }

  // Opt-in diagnostics go to stderr directly; this module has no logger.
  // oxlint-disable-next-line no-console
  console.error(`[eser-ajan/ffi] ${message}`);
};

/** Message text of an arbitrary thrown value, for embedding in diagnostics. */
const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

// ---------------------------------------------------------------------------
// Core module
// ---------------------------------------------------------------------------

/**
 * The directory containing this module — captured at import time via
 * `import.meta.dirname` so that `resolveLibraryPath()` can locate the
 * shared library relative to the source tree.
 */
const FFI_MODULE_DIR: string | undefined = import.meta.dirname;

/** Returns the shared library file extension for the current OS. */
export const getLibraryExtension: () => types.LibraryExtension =
  resolve.getLibraryExtension;

/**
 * Resolves the path to the eser-ajan shared library.
 * Delegates to `resolve.resolveLibraryPath()` with the module directory hint.
 */
export const resolveLibraryPath = (moduleDirHint?: string): string =>
  resolve.resolveLibraryPath(moduleDirHint ?? FFI_MODULE_DIR);

/**
 * What a failed native load needs the reader to know: how node:ffi is turned
 * on and off, and how to point the loader at the library.
 */
const NATIVE_HELP =
  `The native library loads through node:ffi, which needs Node 26.9 or later.\n` +
  `  - --no-experimental-ffi turns node:ffi off; drop that flag to use it.\n` +
  `  - Under the permission model (--permission), node:ffi needs --allow-ffi.\n` +
  `  - Set ESER_AJAN_LIB_PATH to the full path of the library to skip the search.\n` +
  `  See: https://github.com/eser/stack/tree/main/pkg/@eserstack/ajan`;

/** What one open may try, decided from the arguments and the environment. */
interface OpenPlan {
  readonly libraryPath: string | undefined;
  readonly options: LoadOptions | undefined;
  readonly nativeAllowed: boolean;
  readonly wasmAllowed: boolean;
}

/**
 * Splits the overloaded arguments and applies the switches. The same for the
 * async and the synchronous loader.
 *
 * @throws {Error} Under `ESER_AJAN=disabled`.
 */
const planOpen = (
  libraryPathOrOptions?: string | LoadOptions,
  options?: LoadOptions,
): OpenPlan => {
  // Resolve overloaded arguments
  const libraryPath: string | undefined =
    typeof libraryPathOrOptions === "string" ? libraryPathOrOptions : undefined;
  const opts: LoadOptions | undefined =
    typeof libraryPathOrOptions === "object" ? libraryPathOrOptions : options;

  // --- Global kill switch ---
  if (isDisabledByEnv("ESER_AJAN")) {
    debugLog("ALL disabled — ESER_AJAN=disabled");
    throw new Error(
      "Ajan is disabled via ESER_AJAN=disabled environment variable.\n" +
        "Unset ESER_AJAN to re-enable.",
    );
  }

  // --- Determine what's allowed ---
  const nativeAllowed =
    !isDisabledByEnv("ESER_AJAN_NATIVE") && opts?.native !== false;
  const wasmAllowed =
    !isDisabledByEnv("ESER_AJAN_WASM") && opts?.wasm !== false;

  // Say WHICH of the two causes applied. "disabled" alone reads like a global
  // capability being switched off, when the usual cause is a single caller
  // declining a fallback that cannot serve it -- @eserstack/ai passes
  // `wasm: false` because WASM loads and then fails every request (Go's wasip1
  // target has no outbound network), and a provider that is present and broken
  // is worse than one that is absent.
  if (!nativeAllowed) {
    debugLog(
      isDisabledByEnv("ESER_AJAN_NATIVE")
        ? "native disabled by ESER_AJAN_NATIVE — trying WASM fallback"
        : "native not requested by caller — trying WASM fallback",
    );
  }

  if (!wasmAllowed) {
    debugLog(
      isDisabledByEnv("ESER_AJAN_WASM")
        ? "WASM fallback disabled by ESER_AJAN_WASM"
        : "WASM fallback not offered by caller (native only)",
    );
  }

  return { libraryPath, options: opts, nativeAllowed, wasmAllowed };
};

/**
 * The slot one open settles. The async and the synchronous loader share it
 * through the entry of `openLibraries`: each checks it right before its
 * `dlopen` or WASM instantiation and fills it right after, in the same
 * synchronous run, so a process opens the library once whichever loader
 * reaches that step first.
 */
interface OpenSlot {
  settled: types.FFILibrary | null;
}

/** Runs the final, synchronous open step unless the slot is already settled. */
const settle = (
  slot: OpenSlot,
  open: () => types.FFILibrary,
): types.FFILibrary => {
  if (slot.settled === null) {
    slot.settled = open();
  }

  return slot.settled;
};

/** The pool bound of a plan; a bad value is the caller's mistake. */
const planPoolSize = (plan: OpenPlan): number =>
  resolvePoolSize(getEnv("ESER_AJAN_POOL_SIZE"), plan.options?.poolSize);

/** Records a failed native attempt; an explicit path rethrows it. */
const nativeFailed = (plan: OpenPlan, error: unknown): void => {
  debugLog(`native FFI failed: ${errorMessage(error)}`);

  // An explicit path is an assertion that this exact file is the library to
  // use. Answering with WASM instead would serve a different implementation
  // than the caller named, so the failure is theirs to see.
  if (plan.libraryPath !== undefined) {
    throw error;
  }
};

/** The error of a WASM fallback that failed too. */
const wasmFailure = (nativeError: unknown, wasmErr: unknown): Error =>
  new Error(
    (nativeError === undefined
      ? `eser-ajan did not load: node:ffi was not tried, and the WASM fallback failed to load.\n`
      : `eser-ajan did not load through node:ffi, and the WASM fallback also failed to load.\n`) +
      `Native error: ${
        nativeError === undefined
          ? "node:ffi not attempted"
          : errorMessage(nativeError)
      }\n` +
      `WASM error: ${errorMessage(wasmErr)}\n\n` +
      NATIVE_HELP,
    // The native failure is the root cause whenever there was one; the WASM
    // failure is only the fallback declining to paper over it.
    { cause: nativeError ?? wasmErr },
  );

/** The error when the plan allowed no step that could still run. */
const noBackendFailure = (plan: OpenPlan, nativeError: unknown): Error => {
  const reasons: string[] = [];
  if (!plan.nativeAllowed) {
    reasons.push(
      isDisabledByEnv("ESER_AJAN_NATIVE")
        ? "ESER_AJAN_NATIVE=disabled"
        : "native=false in LoadOptions",
    );
  }
  if (!plan.wasmAllowed) {
    reasons.push(
      isDisabledByEnv("ESER_AJAN_WASM")
        ? "ESER_AJAN_WASM=disabled"
        : "wasm=false in LoadOptions",
    );
  }

  // Native ran and failed, and the caller declined the fallback that would have
  // hidden it -- @eserstack/ai is the standing example. "All backends are
  // disabled" would name the caller's own `wasm: false` as the fault and drop
  // the one diagnostic that explains the failure.
  if (nativeError !== undefined) {
    return new Error(
      `eser-ajan did not load through node:ffi, and no fallback is available.\n` +
        `Native error: ${errorMessage(nativeError)}\n` +
        `Fallback unavailable: ${reasons.join(", ")}\n\n` +
        NATIVE_HELP,
      { cause: nativeError },
    );
  }

  return new Error(
    `Both node:ffi and the WASM fallback are disabled.\n` +
      `Reasons: ${reasons.join(", ")}\n\n` +
      `To fix this, unset the relevant environment variables or adjust LoadOptions.`,
  );
};

/**
 * Performs one real open: resolve, dlopen through node:ffi, or fall back to
 * WASM. Every call reaches the runtime, so callers go through
 * {@link loadEserAjan}, which shares the result.
 */
const openEserAjan = async (
  plan: OpenPlan,
  slot: OpenSlot,
): Promise<types.FFILibrary> => {
  // Kept for the failure paths below: whichever of resolveLibraryPath, the
  // node:ffi import or dlopen failed is the only description of WHY native is
  // unavailable, and every later throw has to carry it or it is lost for good.
  let nativeError: unknown;

  // --- Try node:ffi ---
  if (plan.nativeAllowed) {
    const poolSize = planPoolSize(plan);

    try {
      const resolvedPath =
        plan.libraryPath ?? resolve.resolveLibraryPath(FFI_MODULE_DIR);
      const ffi = await backendNode.importFfi();
      return settle(slot, () =>
        backendNode.openWith(ffi, resolvedPath, { poolSize }),
      );
    } catch (error) {
      nativeError = error;
      nativeFailed(plan, error);
    }
  }

  // --- Fall back to WASM ---
  if (plan.wasmAllowed) {
    try {
      const prepared = await reactor.prepareReactor(
        wasmResolve.resolveDefaultWasmPath(),
      );
      return settle(slot, () => reactor.loadPreparedReactor(prepared));
    } catch (wasmErr) {
      throw wasmFailure(nativeError, wasmErr);
    }
  }

  throw noBackendFailure(plan, nativeError);
};

/** {@link openEserAjan} without awaiting, for {@link loadEserAjanSync}. */
const openEserAjanSync = (plan: OpenPlan, slot: OpenSlot): types.FFILibrary => {
  let nativeError: unknown;

  if (plan.nativeAllowed) {
    const poolSize = planPoolSize(plan);

    try {
      const resolvedPath =
        plan.libraryPath ?? resolve.resolveLibraryPath(FFI_MODULE_DIR);
      return settle(slot, () =>
        backendNode.openSync(resolvedPath, { poolSize }),
      );
    } catch (error) {
      nativeError = error;
      nativeFailed(plan, error);
    }
  }

  if (plan.wasmAllowed) {
    try {
      const wasmPath = wasmResolve.resolveDefaultWasmPath();
      return settle(slot, () => reactor.loadReactorWasmSync(wasmPath));
    } catch (wasmErr) {
      throw wasmFailure(nativeError, wasmErr);
    }
  }

  throw noBackendFailure(plan, nativeError);
};

// ---------------------------------------------------------------------------
// Shared handles
// ---------------------------------------------------------------------------

/**
 * A live shared open, plus how many callers still hold it. `slot.settled` is
 * the library once a loader has opened it; until then an async open is in
 * flight.
 */
interface CacheEntry {
  readonly library: Promise<types.FFILibrary>;
  readonly slot: OpenSlot;
  refs: number;
}

/**
 * One entry per distinct request. Keyed on the arguments rather than on the
 * resolved path because the options change what a handle *is*: `wasm: false`
 * must not be served a WASM handle that an earlier permissive caller cached.
 */
const openLibraries = new Map<string, CacheEntry>();

const cacheKey = (
  libraryPath: string | undefined,
  options: LoadOptions | undefined,
): string =>
  JSON.stringify({
    path: libraryPath ?? null,
    native: options?.native ?? null,
    wasm: options?.wasm ?? null,
    poolSize: options?.poolSize ?? null,
  });

/**
 * One caller's handle on a shared library: its own idempotent `close()`, which
 * releases one reference of the entry.
 */
const holdShared = (
  key: string,
  entry: CacheEntry,
  library: types.FFILibrary,
): types.FFILibrary => {
  let released = false;

  return {
    backend: library.backend,
    handshake: library.handshake,
    call: library.call,
    stream: library.stream,
    workers: library.workers,
    close: (): void => {
      if (released) {
        return;
      }

      released = true;

      const current = openLibraries.get(key);
      if (current !== entry) {
        return;
      }

      entry.refs -= 1;
      if (entry.refs > 0) {
        return;
      }

      openLibraries.delete(key);
      library.close();
    },
  };
};

/**
 * Opens the eser-ajan shared library through node:ffi, falling back to WASM
 * when node:ffi or the library cannot load.
 *
 * Callers asking for the same thing share one open, with
 * {@link loadEserAjanSync} too. Roughly twenty packages in
 * this repo each used to hold their own loader singleton, so a process touching
 * logging, shell, formats and codebase paid four `dlopen` calls for one file;
 * they now share one handle.
 *
 * Sharing makes `close()` a cross-package action, so handles are reference
 * counted: every call hands back a wrapper whose `close()` is idempotent for
 * that caller and releases one reference. The library is really closed, and the
 * entry dropped, only when the last holder closes. A caller that closes while
 * others are still using it therefore cannot pull the library out from under
 * them.
 *
 * A failed open is NOT cached. The usual causes are environmental -- the native
 * library has not been built yet, or a permission was not granted -- and those
 * change within a process's lifetime, so a later attempt is allowed to succeed.
 *
 * When `libraryPath` is omitted the library is resolved automatically and a
 * native failure degrades to WASM. When it is given, a native failure is
 * rethrown untouched: the caller named a specific file, so answering with a
 * different implementation would be wrong.
 *
 * @param libraryPathOrOptions - Optional explicit path **or** a `LoadOptions` object.
 * @param options - Optional `LoadOptions` when a library path is also provided.
 * @returns A promise that resolves to a unified FFI library handle.
 * @throws {Error} If neither native FFI nor WASM fallback is available. Errors
 *   raised after a native attempt carry that attempt's error as `cause`.
 */
export const loadEserAjan = async (
  libraryPathOrOptions?: string | LoadOptions,
  options?: LoadOptions,
): Promise<types.FFILibrary> => {
  const libraryPath: string | undefined =
    typeof libraryPathOrOptions === "string" ? libraryPathOrOptions : undefined;
  const opts: LoadOptions | undefined =
    typeof libraryPathOrOptions === "object" ? libraryPathOrOptions : options;

  const key = cacheKey(libraryPath, opts);
  let entry = openLibraries.get(key);

  if (entry === undefined) {
    const slot: OpenSlot = { settled: null };
    // planOpen throws under ESER_AJAN=disabled; inside the async function
    // the throw becomes this promise's rejection.
    const library = (async () =>
      await openEserAjan(planOpen(libraryPathOrOptions, options), slot))();
    const created: CacheEntry = { library, slot, refs: 0 };
    entry = created;
    openLibraries.set(key, created);

    // Drop the entry on failure so the next caller retries rather than
    // inheriting a rejection that described a since-fixed environment. The
    // catch is attached before any await so a rejection cannot go unhandled.
    library.catch(() => {
      if (openLibraries.get(key) === created) {
        openLibraries.delete(key);
      }
    });
  }

  entry.refs += 1;

  return holdShared(key, entry, await entry.library);
};

/**
 * Opens the eser-ajan shared library like {@link loadEserAjan}, without
 * awaiting, for callers that cannot be async.
 *
 * It follows the same loader order (node:ffi, then the WASM build), honours
 * the same switches and options, and throws the same errors. It shares its
 * opens with {@link loadEserAjan}: whichever of the two runs first opens the
 * library, and the other gets that library, also when it is called while an
 * async open is still in flight.
 *
 * node:ffi comes from `process.getBuiltinModule`. The WASM fallback compiles
 * the module on the calling thread (`new WebAssembly.Module`), which blocks it
 * for the whole compile; the README gives a measured figure. Prefer
 * {@link loadEserAjan} wherever the caller can await.
 *
 * @param libraryPathOrOptions - Optional explicit path **or** a `LoadOptions` object.
 * @param options - Optional `LoadOptions` when a library path is also provided.
 * @returns A unified FFI library handle.
 * @throws {Error} If neither native FFI nor WASM fallback is available, as
 *   {@link loadEserAjan} rejects.
 */
export const loadEserAjanSync = (
  libraryPathOrOptions?: string | LoadOptions,
  options?: LoadOptions,
): types.FFILibrary => {
  const plan = planOpen(libraryPathOrOptions, options);
  const key = cacheKey(plan.libraryPath, plan.options);
  let entry = openLibraries.get(key);

  if (entry === undefined) {
    const slot: OpenSlot = { settled: null };
    // A failed open throws here and leaves nothing behind, as in loadEserAjan.
    const library = openEserAjanSync(plan, slot);
    entry = { library: Promise.resolve(library), slot, refs: 0 };
    openLibraries.set(key, entry);
  } else if (entry.slot.settled === null) {
    // An async open is in flight: open now into its slot, and the async open
    // returns this library when it reaches its own open step.
    openEserAjanSync(plan, entry.slot);
  }

  entry.refs += 1;

  return holdShared(key, entry, entry.slot.settled!);
};

/** Bind a json adapter to a caller-owned native or WASM library. */
export const jsonAdapter =
  (
    lib: types.FFILibrary,
  ): ((
    input: bindings.RequestOf<"formatValidateJSON">,
  ) => bindings.ResponseOf<"formatValidateJSON">) =>
  (input) =>
    lib.call("formatValidateJSON", input);

/** Bind a calendar adapter to a caller-owned native or WASM library. */
export const calendarAdapter =
  (
    lib: types.FFILibrary,
  ): ((
    input: bindings.RequestOf<"calendarNext">,
  ) => bindings.ResponseOf<"calendarNext">) =>
  (input) =>
    lib.call("calendarNext", input);

/** Bind a resilience adapter to a caller-owned native or WASM library. */
export const resilienceAdapter =
  (
    lib: types.FFILibrary,
  ): ((
    input: bindings.RequestOf<"retryDelay">,
  ) => bindings.ResponseOf<"retryDelay">) =>
  (input) =>
    lib.call("retryDelay", input);

/** Bind workingTime to a caller-owned native or WASM handle. */
export const availabilityAdapter =
  (lib: types.FFILibrary) =>
  (
    input: bindings.RequestOf<"calendarWork">,
  ): bindings.ResponseOf<"calendarWork"> =>
    lib.call("calendarWork", input);
/** Bind graph scheduling to a caller-owned native or WASM handle. */
export const scheduleAdapter =
  (lib: types.FFILibrary) =>
  (
    input: bindings.RequestOf<"graphSchedule">,
  ): bindings.ResponseOf<"graphSchedule"> =>
    lib.call("graphSchedule", input);
