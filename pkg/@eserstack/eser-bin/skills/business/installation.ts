// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as catalog from "./catalog.ts";

export type Change = {
  readonly slug: string;
  readonly action: "install" | "unchanged" | "conflict";
  readonly destination: string;
};
export type Files = Readonly<Record<string, string>>;
export type Installation = { readonly change: Change; readonly files: Files };
export type Store = {
  readonly digest: (text: string) => string;
  readonly inspect: (destination: string, files: Files) => Change["action"];
  readonly commit: (items: readonly Installation[]) => void;
};

export const plan = (
  source: catalog.Catalog,
  slugs: readonly string[],
  store: Store,
): Installation[] =>
  catalog.resolve(source, slugs).map((skill) => {
    const destination = ".agents/skills/" + skill.slug;
    if (skill.files["SKILL.md"] !== skill.agent || skill.agent.length === 0)
      throw new Error("Missing matching SKILL.md for " + skill.slug);
    for (const [file, text] of Object.entries(skill.files)) {
      if (
        !/^(?:SKILL\.md|references\/[\w.-]+\.md)$/.test(file) ||
        store.digest(text) !== skill.digests[file]
      )
        throw new Error("Check skill file and digest: " + file);
    }
    const digests = Object.fromEntries(
      Object.entries(skill.digests).sort(([a], [b]) =>
        a < b ? -1 : a > b ? 1 : 0,
      ),
    );
    const files = {
      ...skill.files,
      ".eser.json": JSON.stringify({ digests, version: source.version }) + "\n",
    };
    return {
      change: {
        slug: skill.slug,
        destination,
        action: store.inspect(destination, files),
      },
      files,
    };
  });
export const apply = (
  source: catalog.Catalog,
  slugs: readonly string[],
  store: Store,
): Change[] => {
  const items = plan(source, slugs, store);
  const conflict = items.find((item) => item.change.action === "conflict");
  if (conflict !== undefined)
    throw new Error(
      "Preserve existing edits in " + conflict.change.destination,
    );
  const writes = items.filter((item) => item.change.action === "install");
  if (writes.length > 0) store.commit(writes);
  return items.map((item) => item.change);
};
