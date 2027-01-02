#!/usr/bin/env node
// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as child from "node:child_process";
import * as path from "node:path";
import * as assets from "./assets.ts";
import * as process from "node:process";
import * as skills from "./skills/command.ts";
import * as cli from "./dispatch.ts";
import * as launcher from "./launcher.ts";

const launch = (
  binary: string,
  args: readonly string[],
  env = process.env,
): number => {
  const result = child.spawnSync(binary, args, { stdio: "inherit", env });
  if (result.error !== undefined) throw result.error;
  return launcher.exitCodeOf(result.status, result.signal);
};

const fetchAsset = async (component: assets.Component): Promise<string> =>
  await assets.acquire(assets.packaged(), component, {
    offline: process.env["ESER_OFFLINE"] === "1",
  });

const commands = new Map<string, cli.Command>();
commands.set("skills", skills.command);
commands.set("prefetch", async (args, output) => {
  const components: readonly assets.Component[] = [
    "eser",
    "noskills",
    "ajan",
    "wasm",
  ];
  const selected =
    args.length === 0
      ? components
      : components.filter((component) => args.includes(component));
  if (args.length !== 0 && selected.length !== new Set(args).size)
    throw new Error("Use eser prefetch [eser noskills ajan wasm]");
  const paths = await Promise.all(selected.map(fetchAsset));
  for (const file of paths) output.writeln(file);
  return 0;
});
commands.set("noskills", async (args) =>
  launch(await fetchAsset("noskills"), args),
);
for (const [name, file] of [
  ["laroux", "laroux-server/cli.js"],
  ["posts", "posts/main.js"],
] as const) {
  commands.set(name, async (args) => {
    const entry = path.resolve(import.meta.dirname, "..", file);
    if (name === "laroux" && args[0] === "dev") {
      return launch(await fetchAsset("eser"), [name, ...args], {
        ...process.env,
        ESER_LAROUX_NODE: process.execPath,
        ESER_LAROUX_ENTRY: entry,
      });
    }
    return launch(process.execPath, [entry, ...args]);
  });
}
const forward: cli.Command = async (args) =>
  launch(await fetchAsset("eser"), args);

export const main = (args: readonly string[]): Promise<number> =>
  cli.dispatch(args, commands, forward);

if (import.meta.main) {
  // oxlint-disable-next-line node/no-top-level-await
  globalThis.process.exitCode = await main(process.argv.slice(2));
}
