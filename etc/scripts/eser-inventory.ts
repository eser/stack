// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Generate the public migration inventory directly from the workspace. */
/* oxlint-disable no-console */
import * as crossRuntime from "../../pkg/@eserstack/standards/cross-runtime/mod.ts";

const { runtime } = crossRuntime;
export const root: string = runtime.path.resolve(import.meta.dirname, "../..");
export const packages: string = runtime.path.join(root, "pkg", "@eserstack");

const destinations: Readonly<Record<string, string>> = {
  shell: "shell",
  logging: "logging",
  agents: "ai/agents",
  ai: "ai",
  ajan: "ajan",
  bundler: "bundler",
  codebase: "codebase",
  kit: "kit",
  laroux: "laroux",
  "laroux-bundler": "laroux/bundler",
  "laroux-react": "laroux/react",
  "laroux-server": "laroux/server",
  "noskills-client": "noskills",
  posts: "posts",
  workflows: "workflows",
  "app-runtime": "core/runtime",
};
const core = new Set(
  "cache collector config crypto cs di events formats fp functions http httpclient parsing primitives standards streams test-kit testing webtransport".split(
    " ",
  ),
);

export type Manifest = {
  readonly name: string;
  readonly version: string;
  readonly exports?: Readonly<Record<string, string>>;
  readonly bin?: Readonly<Record<string, string>>;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
  readonly files?: readonly string[];
  readonly private?: boolean;
};
export type Entry = { readonly directory: string; readonly manifest: Manifest };
export const workspace = async (): Promise<Entry[]> => {
  const entries: Entry[] = [];
  for await (const item of runtime.fs.readDir(packages)) {
    if (!item.isDirectory) continue;
    const file = runtime.path.join(packages, item.name, "package.json");
    if (await runtime.fs.exists(file)) {
      entries.push({
        directory: item.name,
        manifest: JSON.parse(await runtime.fs.readTextFile(file)) as Manifest,
      });
    }
  }
  return entries.sort((a, b) => a.directory.localeCompare(b.directory, "en"));
};

type Mapping = { readonly destination: string; readonly source: string };
export type Inventory = {
  readonly imports: Record<string, Mapping>;
  readonly commands: Record<string, Mapping>;
  readonly assets: Record<string, readonly string[]>;
};

export const inventory = (entries: readonly Entry[]): Inventory => {
  const imports: Record<string, Mapping> = {};
  const commands: Record<string, Mapping> = {};
  const assets: Record<string, readonly string[]> = {};
  const seen = new Set<string>();
  for (const { directory, manifest } of entries) {
    const name = manifest.name;
    if (manifest.exports !== undefined) {
      const base = core.has(directory)
        ? `core/${directory}`
        : destinations[directory];
      if (base === undefined)
        throw new Error(`Assign a public path to ${name}`);
      for (const [key, file] of Object.entries(manifest.exports)) {
        const suffix = key === "." ? "" : key.slice(1);
        const destination = `eser/${base}${suffix.replace(/^\/domain(?=\/|$)/, "/business")}`;
        if (seen.has(destination) || Object.hasOwn(imports, name + suffix))
          throw new Error(`Duplicate export ${destination} for ${name}`);
        seen.add(destination);
        imports[name + suffix] = {
          destination,
          source: `${directory}/${file.slice(2)}`,
        };
      }
    }
    for (const [bin, file] of Object.entries(manifest.bin ?? {})) {
      if (Object.hasOwn(commands, bin)) throw new Error(`Duplicate bin ${bin}`);
      commands[bin] = {
        destination: bin === "eser" ? bin : `eser ${bin.replace(/^eser-/, "")}`,
        source: `${directory}/${file.slice(2)}`,
      };
    }
    if (manifest.exports === undefined && manifest.bin === undefined) {
      if (
        !/^(?:ajan|eser|noskills)-(?:wasm|(?:linux|darwin|win32)-(?:arm64|x64))$/.test(
          directory,
        ) ||
        manifest.files === undefined
      )
        throw new Error(`Classify package ${name}`);
      assets[name] = manifest.files.map((file) => `${directory}/${file}`);
    }
  }
  return { imports, commands, assets };
};

if (import.meta.main) {
  // oxlint-disable-next-line node/no-top-level-await
  console.log(JSON.stringify(inventory(await workspace()), null, 2));
}
