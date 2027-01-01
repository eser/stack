// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Share one Node process for library emits. Each compiler still uses its
// package's tsconfig, and the bridge waits separately for native outputs.
import * as crossRuntime from "../../pkg/@eserstack/standards/cross-runtime/mod.ts";
import * as library from "./build-library.ts";

const { runtime } = crossRuntime;
const build = async (file: string): Promise<void> => {
  const manifest: {
    name: string;
    scripts?: { build?: string; prebuild?: string; postbuild?: string };
  } = JSON.parse(await runtime.fs.readTextFile(file));
  const scripts = manifest.scripts;
  if (manifest.name === "@eserstack/ajan" || scripts?.build === undefined)
    return;

  const dir = runtime.path.dirname(runtime.path.resolve(file));
  if (
    scripts.build === "node ../../../etc/scripts/build-library.ts" &&
    scripts.prebuild === undefined &&
    scripts.postbuild === undefined
  ) {
    await library.buildLibrary(dir, []);
    return;
  }

  // Leave custom build commands and lifecycle hooks to pnpm.
  const result = await runtime.exec.spawn("pnpm", ["run", "build"], {
    cwd: dir,
    stdout: "inherit",
    stderr: "inherit",
    signal: AbortSignal.timeout(180000),
  });
  if (!result.success)
    throw new Error(`pnpm build in ${dir} exited with ${result.code}`);
};

const main = async (): Promise<void> => {
  const files = runtime.process.args.values();
  const worker = async (): Promise<void> => {
    for (const file of files) {
      // oxlint-disable-next-line no-await-in-loop
      await build(file);
    }
  };
  const results = await Promise.allSettled(Array.from({ length: 4 }, worker));
  for (const result of results) {
    if (result.status === "rejected") throw result.reason;
  }
};

if (import.meta.main) {
  // oxlint-disable-next-line node/no-top-level-await
  await main();
}
