// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// CI only. Keep Node's test discovery globs and reporters, but amortize
// startup and coverage collection across explicitly compatible test files.
import * as nodeFs from "node:fs";
import * as url from "node:url";
import * as crossRuntime from "../../pkg/@eserstack/standards/cross-runtime/mod.ts";

const { fs, path, process, exec } = crossRuntime.runtime;

const main = async (): Promise<void> => {
  const flags = [...process.args];
  const firstGlob = flags.findIndex((arg) => !arg.startsWith("--"));
  if (firstGlob < 0) throw new Error("Expected test patterns");
  const patterns = flags.splice(firstGlob);
  const files = new Set(nodeFs.globSync(patterns));
  if (files.size === 0) throw new Error("No tests found");

  const groups = await fs.readTextFile(
    path.join(import.meta.dirname, "node-groups.txt"),
  );
  const batches = groups
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"))
    .map((line) => {
      const [pkg, ...members] = line.split(/\s+/);
      if (members.length === 0) throw new Error("Empty test group " + line);
      return members
        .map((member) => {
          const file = "pkg/@eserstack/" + pkg + "/" + member + ".test.ts";
          if (!files.delete(file))
            throw new Error("Missing or duplicate test " + file);
          return "import " + JSON.stringify(url.pathToFileURL(file).href) + ";";
        })
        .join("\n");
    });

  const scratch = await fs.makeTempDir({ prefix: "eser-tests-" });
  try {
    const entries = await Promise.all(
      batches.map(async (source, index) => {
        const entry = path.join(scratch, String(index) + ".test.mjs");
        await fs.writeTextFile(entry, source);
        return entry;
      }),
    );
    // Unlisted files (including all new tests) retain process isolation.
    const result = await exec.spawn(
      process.execPath(),
      [...flags, ...files, ...entries],
      {
        stdout: "inherit",
        stderr: "inherit",
      },
    );
    if (!result.success)
      throw new Error("Node tests failed with exit code " + result.code);
  } finally {
    await fs.remove(scratch, { recursive: true });
  }
};

// oxlint-disable-next-line node/no-top-level-await
await main();
