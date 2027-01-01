// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as ffi from "../ffi-client.ts";

export type Source = { readonly cwd?: string; readonly registryUrl?: string };
export type Query = Source & {
  readonly language?: string;
  readonly scale?: string;
  readonly tag?: string;
};
export type Apply = Source & {
  readonly recipeName: string;
  readonly local?: boolean;
  readonly dryRun?: boolean;
  readonly force?: boolean;
  readonly skipExisting?: boolean;
  readonly variables?: Readonly<Record<string, string>>;
  readonly verbose?: boolean;
};
export type Response = {
  readonly recipes?: readonly unknown[];
  readonly error?: string;
  readonly depInfo?: {
    readonly instructions: readonly string[];
    readonly warnings: readonly string[];
  };
};
export type RecipeRunner = (
  operation: "kitListRecipes" | "kitApplyRecipe",
  options: Query | Apply,
) => Promise<Response>;

const native: RecipeRunner = async (operation, options) => {
  await ffi.ensureLib();
  const lib = ffi.getLib();
  if (lib?.backend !== "native")
    throw new Error("Native kitfx is unavailable", {
      cause: ffi.getLoadError(),
    });
  return await lib.call(operation, options);
};

/** Dispatch exactly once, even if a post-install command fails after writing files. */
export const createRecipes = (
  run: RecipeRunner = native,
): {
  list(query?: Query): Promise<Response>;
  apply(options: Apply): Promise<Response>;
} => {
  const execute = async (
    operation: Parameters<RecipeRunner>[0],
    options: Query | Apply,
  ): Promise<Response> => {
    const answer = await run(operation, options);
    if (answer.error) throw new Error(answer.error);
    return answer;
  };
  return {
    list: (query: Query = {}) => execute("kitListRecipes", query),
    apply: (options: Apply) => execute("kitApplyRecipe", options),
  };
};
