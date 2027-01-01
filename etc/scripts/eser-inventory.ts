// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Generate the public migration inventory directly from the workspace. */
/* oxlint-disable no-console */
import * as crossRuntime from "../../pkg/@eserstack/standards/cross-runtime/mod.ts";

const { runtime } = crossRuntime;
export const root: string = runtime.path.resolve(import.meta.dirname, "../..");
export const packages: string = runtime.path.join(root, "pkg", "@eserstack");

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
type Mapping = { readonly destination: string; readonly source: string };
export type Inventory = {
  readonly imports: Record<string, Mapping>;
  readonly commands: Record<string, Mapping>;
  readonly assets: Record<string, readonly string[]>;
};

export const inventory = async (): Promise<
  Inventory & { readonly workspace: Entry[] }
> => {
  const answer = await runtime.exec.spawn(
    "go",
    ["run", "./cmd/eser", "codebase", "dist", "inventory"],
    {
      cwd: root,
      stdout: "piped",
      stderr: "piped",
      signal: AbortSignal.timeout(180000),
    },
  );
  if (!answer.success) throw new Error(new TextDecoder().decode(answer.stderr));
  return JSON.parse(new TextDecoder().decode(answer.stdout));
};
export const workspace = async (): Promise<Entry[]> =>
  (await inventory()).workspace;

if (import.meta.main) {
  // oxlint-disable-next-line node/no-top-level-await
  console.log(JSON.stringify(await inventory(), null, 2));
}
