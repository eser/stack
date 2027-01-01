// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as events from "@eserstack/events";
import * as task from "@eserstack/functions/task";
import * as logging from "@eserstack/logging/sinks";
import * as results from "@eserstack/primitives/results";
import * as flags from "@eserstack/shell/args/flags";
import * as streams from "@eserstack/streams";

export type Command = (
  args: readonly string[],
  output: streams.Output,
) => Promise<number>;
export type Commands = ReadonlyMap<string, Command>;

export const dispatch = async (
  args: readonly string[],
  commands: Commands,
  fallback: Command,
  options: {
    readonly registry?: events.Registry;
    readonly output?: streams.Output;
    readonly report?: (error: Error) => void;
  } = {},
): Promise<number> => {
  const name = flags.parseArgs(args, { stopEarly: true }).positionals[0] ?? "";
  const command = name === args[0] ? commands.get(name) : undefined;
  const bus = (options.registry ?? new events.Registry()).build();
  const output =
    options.output ?? streams.output({ sink: streams.sinks.stdout() });
  const operation = task.fromPromise(
    () =>
      command === undefined
        ? fallback(args, output)
        : command(args.slice(1), output),
    (error) => (error instanceof Error ? error : new Error(String(error))),
  );
  let code = 1;
  try {
    bus.dispatch("command:start", { detail: { name } });
    const result = await task.runTask(operation);
    if (results.isFail(result)) {
      if (options.report !== undefined) options.report(result.error);
      else {
        const errors = streams.output({ sink: streams.sinks.stderr() });
        try {
          await logging.getOutputSink(errors)(
            logging.errorRecord(["eser.cli"], result.error.message),
          );
        } finally {
          await errors.close();
        }
      }
    } else code = result.value;
    return code;
  } finally {
    if (options.output === undefined) await output.close();
    else await output.flush();
    bus.dispatch("command:end", { detail: { name, code } });
  }
};
