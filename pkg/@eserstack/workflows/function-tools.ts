// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Tools that run a function as a workflow step: a TypeScript `Handler`, or a
 * function registered in Go (ADR 0011).
 *
 * The input of the function is the options of the step, the ones the manifest
 * gives and the ones the engine adds (`root`, `fix`, `dryRun`, `_args`,
 * `_changedFiles`), the same input the Go engine gives a function step. The
 * step's signal ends the function: a TypeScript handler reads it from its
 * `Cancellable` context, and a native function stops through its Go context.
 *
 * A native function that declares the `workflow` trigger answers a `ToolOutput`
 * (`passed`, `issues`, `mutations`, `stats`), which fills the result of the
 * step; the tools read its triggers from its descriptor, so they decide as the
 * Go engine does. An output of such a function that is not a `ToolOutput` is an
 * error. Any other native function passes its step whatever it answers. A
 * TypeScript handler has no triggers: an output of the `ToolOutput` shape fills
 * the result, and any other passes the step. An output that does not fill the
 * result is not kept: the stats of a TypeScript step hold numbers only.
 *
 * A function that fails with a `ValidationError` or an `AdaptError` fails the
 * step with its message and the run goes on. Any other failure is thrown, which
 * stops the run unless the step sets `continueOnError`.
 *
 * @module
 */

import * as native from "@eserstack/functions/native";
import type * as handler from "@eserstack/functions/handler";
import * as task from "@eserstack/functions/task";
import * as results from "@eserstack/primitives/results";
import type {
  WorkflowFileMutation,
  WorkflowIssue,
  WorkflowTool,
  WorkflowToolResult,
} from "./types.ts";

/** The error a function step fails with: the tag and the message. */
export type FunctionStepError = {
  readonly _tag: string;
  readonly message: string;
};

/**
 * A function the workflow engine runs as a step. The input is the options of
 * the step. A handler that needs the step's signal takes a `Cancellable`
 * context; one that does not takes none. `fromNative` returns the first kind.
 */
export type StepHandler =
  | handler.Handler<
      Readonly<Record<string, unknown>>,
      unknown,
      FunctionStepError,
      task.Cancellable
    >
  | handler.Handler<
      Readonly<Record<string, unknown>>,
      unknown,
      FunctionStepError,
      void
    >;

/** What a function answers to fill the result of its step. */
export type ToolOutput = {
  readonly passed: boolean;
  readonly issues?: readonly WorkflowIssue[];
  readonly mutations?: readonly WorkflowFileMutation[];
  readonly stats?: Readonly<Record<string, unknown>>;
};

const TOOL_OUTPUT_KEYS: ReadonlySet<string> = new Set([
  "passed",
  "issues",
  "mutations",
  "stats",
]);

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isToolOutput = (value: unknown): value is ToolOutput =>
  isRecord(value) &&
  typeof value["passed"] === "boolean" &&
  Object.keys(value).every((key) => TOOL_OUTPUT_KEYS.has(key));

const numbersOf = (
  stats: Readonly<Record<string, unknown>> | undefined,
): Record<string, number> =>
  Object.fromEntries(
    Object.entries(stats ?? {}).filter(
      (entry): entry is [string, number] => typeof entry[1] === "number",
    ),
  );

/**
 * Read the output of a TypeScript handler as the result of a step. An output
 * that is a `ToolOutput` is the result; any other output passes the step. The
 * tools of native functions decide by the `workflow` trigger instead.
 *
 * ```ts
 * import * as workflows from "@eserstack/workflows/mod";
 *
 * const result = workflows.toolResultOfOutput("check", {
 *   passed: false,
 *   issues: [{ message: "a.txt: file does not end with a newline" }],
 * });
 * // { name: "check", passed: false, issues: [...], mutations: [], stats: {} }
 * ```
 */
export const toolResultOfOutput = (
  name: string,
  output: unknown,
): WorkflowToolResult =>
  isToolOutput(output)
    ? {
        name,
        passed: output.passed,
        issues: output.issues ?? [],
        mutations: output.mutations ?? [],
        stats: numbersOf(output.stats),
      }
    : { name, passed: true, issues: [], mutations: [], stats: {} };

/**
 * Read the output of a native function that declares the `workflow` trigger, the
 * way the Go engine reads it: a field it does not know is an error, and `passed`
 * is false unless the function sets it. The items of `issues` and `mutations`
 * are taken as they are.
 */
const toolResultOfWorkflowOutput = (
  name: string,
  output: unknown,
): WorkflowToolResult => {
  const fail = (reason: string): never => {
    throw new Error(
      `${name}: the function declares the workflow trigger but its output is not a ToolOutput: ${reason}`,
    );
  };

  if (!isRecord(output)) {
    return fail("not an object");
  }

  const unknown = Object.keys(output).filter(
    (key) => !TOOL_OUTPUT_KEYS.has(key),
  );

  if (unknown.length > 0) {
    return fail(`unknown field ${JSON.stringify(unknown[0])}`);
  }

  const { passed, issues, mutations, stats } = output;

  // null reads as absent, as encoding/json reads it.
  if (passed !== undefined && passed !== null && typeof passed !== "boolean") {
    return fail('"passed" is not a boolean');
  }

  if (issues !== undefined && issues !== null && !Array.isArray(issues)) {
    return fail('"issues" is not an array');
  }

  if (
    mutations !== undefined &&
    mutations !== null &&
    !Array.isArray(mutations)
  ) {
    return fail('"mutations" is not an array');
  }

  if (stats !== undefined && stats !== null && !isRecord(stats)) {
    return fail('"stats" is not an object');
  }

  return {
    name,
    passed: passed ?? false,
    issues: (issues ?? []) as readonly WorkflowIssue[],
    mutations: (mutations ?? []) as readonly WorkflowFileMutation[],
    stats: numbersOf(isRecord(stats) ? stats : undefined),
  };
};

/** The trigger a native function declares to answer a `ToolOutput`. */
const WORKFLOW_TRIGGER = "workflow";

const declaresWorkflow = (info: NativeFunctionInfo): boolean =>
  info.triggers?.includes(WORKFLOW_TRIGGER) === true;

/** Reads the output of a step's function as the result of the step. */
type OutputReader = (name: string, output: unknown) => WorkflowToolResult;

const passedStep: OutputReader = (name) => ({
  name,
  passed: true,
  issues: [],
  mutations: [],
  stats: {},
});

const readerOf = (info: NativeFunctionInfo): OutputReader =>
  declaresWorkflow(info) ? toolResultOfWorkflowOutput : passedStep;

const failedStep = (name: string, message: string): WorkflowToolResult => ({
  name,
  passed: false,
  issues: [{ message }],
  mutations: [],
  stats: {},
});

const runStepHandler = async (
  name: string,
  stepHandler: StepHandler,
  options: Readonly<Record<string, unknown>>,
  signal: AbortSignal,
  readOutput: OutputReader,
): Promise<WorkflowToolResult> => {
  // A task that needs no context ignores the one it is given, so both kinds of
  // handler run with the step's signal as their context.
  const started = stepHandler(options) as task.Task<
    unknown,
    FunctionStepError,
    task.Cancellable
  >;
  const result = await started.execute({ signal });

  if (results.isOk(result)) {
    return readOutput(name, result.value);
  }

  const { error } = result;

  if (error._tag === "ValidationError" || error._tag === "AdaptError") {
    return failedStep(name, error.message);
  }

  throw new Error(`${name}: ${error.message}`, { cause: error });
};

/**
 * Run a TypeScript `Handler` as a workflow tool.
 *
 * ```ts
 * import * as functions from "@eserstack/functions";
 * import * as workflows from "@eserstack/workflows/mod";
 *
 * const countFiles = workflows.createHandlerTool(
 *   "count-files",
 *   "Count the files a step names",
 *   (options) =>
 *     functions.task.succeed({
 *       passed: true,
 *       stats: { files: String(options["root"]).length },
 *     }),
 * );
 * ```
 *
 * @param name - The name a step uses for the tool
 * @param description - What the tool does
 * @param stepHandler - The function; its input is the options of the step
 */
export const createHandlerTool = (
  name: string,
  description: string,
  stepHandler: StepHandler,
): WorkflowTool => ({
  name,
  description,
  run: (options, context) =>
    runStepHandler(
      name,
      stepHandler,
      options,
      context.signal,
      toolResultOfOutput,
    ),
});

const nativeStepHandler = (
  caller: native.NativeCaller,
  name: string,
): StepHandler =>
  native.fromNative<Readonly<Record<string, unknown>>, unknown>(caller, name);

/** The name of the tool `createNativeFunctionTool` makes. */
export const NATIVE_FUNCTION_TOOL = "native-function";

/**
 * A tool that runs a function registered in Go, chosen by the `function`
 * option of the step. The other options are its input.
 *
 * ```yaml
 * - native-function:
 *     function: validate-eof
 *     exclude: [node_modules]
 * ```
 *
 * The caller is the port to the native library, the way `fromNative` takes it:
 * `callFunction` of `@eserstack/ajan/ffi/functions` on a loaded library. The
 * functions are the descriptors the step may name, the list `listFunctions` of
 * the same module gives: the triggers of a function decide whether its output
 * is the result of the step. A step without `function` fails with a message
 * that says so, and a step that names a function the list does not have is an
 * error.
 *
 * @param caller - Reaches the native library
 * @param functions - The functions a step may name, with their triggers
 */
export const createNativeFunctionTool = (
  caller: native.NativeCaller,
  functions: readonly NativeFunctionInfo[],
): WorkflowTool => {
  const known = new Map(functions.map((info) => [info.name, info]));

  return {
    name: NATIVE_FUNCTION_TOOL,
    description: "Run a function registered in the native library (Go)",
    run: (options, context) => {
      const { function: functionName, ...input } = options;

      if (typeof functionName !== "string" || functionName === "") {
        return Promise.resolve(
          failedStep(
            NATIVE_FUNCTION_TOOL,
            'option "function" (string) is required: the name of the native function',
          ),
        );
      }

      const info = known.get(functionName);

      if (info === undefined) {
        return Promise.reject(
          new Error(
            `${functionName}: not among the native functions the tool was given`,
          ),
        );
      }

      return runStepHandler(
        functionName,
        nativeStepHandler(caller, functionName),
        input,
        context.signal,
        readerOf(info),
      );
    },
  };
};

/** What a native function says about itself; a descriptor from the bridge has it. */
export type NativeFunctionInfo = {
  readonly name: string;
  readonly description?: string;
  /**
   * The invocation sources the function declares. A function that declares
   * `workflow` answers a `ToolOutput`; without it, the function passes its step.
   */
  readonly triggers?: readonly string[];
};

/**
 * One tool per native function, each under the function's own name, so a step
 * names it directly like it names any other tool.
 *
 * ```ts
 * import * as workflows from "@eserstack/workflows/mod";
 *
 * declare const caller: workflows.NativeCaller;
 *
 * const registry = workflows.createRegistry();
 * registry.registerAll(
 *   workflows.createNativeFunctionTools(caller, [
 *     { name: "validate-eof", triggers: ["workflow"] },
 *   ]),
 * );
 * ```
 *
 * @param caller - Reaches the native library
 * @param functions - The functions to expose, such as the list the bridge gives
 */
export const createNativeFunctionTools = (
  caller: native.NativeCaller,
  functions: readonly NativeFunctionInfo[],
): readonly WorkflowTool[] =>
  functions.map((info) => {
    const stepHandler = nativeStepHandler(caller, info.name);
    const readOutput = readerOf(info);

    return {
      name: info.name,
      description: info.description ?? `Native function ${info.name}`,
      run: (options, context) =>
        runStepHandler(
          info.name,
          stepHandler,
          options,
          context.signal,
          readOutput,
        ),
    };
  });

export type { NativeCaller } from "@eserstack/functions/native";
