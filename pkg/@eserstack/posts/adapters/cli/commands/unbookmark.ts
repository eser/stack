// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * `eser posts unbookmark <post-id> --platform=<platform>`
 *
 * @module
 */

import * as results from "@eserstack/primitives/results";
import * as task from "@eserstack/functions/task";
import type * as shellArgs from "@eserstack/shell/args";
import type { Platform } from "../../../domain/values/platform.ts";
import * as wiring from "../wiring.ts";
import * as output from "../output.ts";

export const main = async (
  args?: readonly string[],
): Promise<shellArgs.CliResult<void>> => {
  let platform: Platform | undefined;
  let postIdArg: string | undefined;

  for (const arg of args ?? []) {
    if (arg.startsWith("--platform=")) {
      platform = arg.slice("--platform=".length) as Platform;
    } else if (!arg.startsWith("--")) {
      if (postIdArg !== undefined)
        return results.fail({
          message:
            "posts unbookmark: unexpected argument " + JSON.stringify(arg),
          exitCode: 2,
        });
      postIdArg = arg;
    }
  }

  if (postIdArg === undefined || platform === undefined) {
    await output.outputError(
      "Usage: eser posts unbookmark <post-id> --platform=<platform>",
    );
    return results.fail({ exitCode: 1 });
  }

  const { cliTriggers } = await wiring.createAppContext();

  const result = await task.runTask(
    cliTriggers.removeBookmark({ postId: postIdArg, platform }),
  );
  if (results.isFail(result)) {
    await output.outputError(result.error.message);
    return results.fail({ exitCode: 1 });
  }
  await output.outputSuccess(
    `Removed bookmark for ${postIdArg} on ${platform}`,
  );
  return results.ok(undefined);
};
