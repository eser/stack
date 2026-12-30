// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

export type Skill = {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly topic: string;
  readonly source: string;
  readonly dependencies: readonly string[];
  readonly human: string;
  readonly agent: string;
  readonly files: Readonly<Record<string, string>>;
  readonly digests: Readonly<Record<string, string>>;
};
export type Catalog = {
  readonly version: string;
  readonly skills: readonly Skill[];
};
export type Source = () => Catalog;
export type View = "human" | "agent" | "all";
export type Renderer = (skill: Skill, view: View) => string;

export const render: Renderer = (skill, view) =>
  view === "all" ? skill.human + "\n\n" + skill.agent : skill[view];

export const resolve = (
  catalog: Catalog,
  slugs: readonly string[],
): Skill[] => {
  const bySlug = new Map(catalog.skills.map((s) => [s.slug, s]));
  if (bySlug.size !== catalog.skills.length)
    throw new Error("Duplicate skill slug");
  const result = new Map<string, Skill>();
  const stack = new Set<string>();
  const visit = (key: string): void => {
    if (result.has(key)) return;
    if (stack.has(key)) throw new Error("Dependency cycle at " + key);
    const skill = bySlug.get(key);
    if (skill === undefined) {
      const suggestion = catalog.skills.find((s) =>
        s.slug.includes(key.slice(0, 3)),
      );
      throw new Error(
        "Unknown skill " +
          key +
          ". " +
          (suggestion === undefined
            ? "Run eser skills list."
            : "Try " + suggestion.slug + "."),
      );
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(key))
      throw new Error("Unsafe skill slug: " + key);
    stack.add(key);
    skill.dependencies.forEach(visit);
    result.set(skill.slug, skill);
    stack.delete(key);
  };
  slugs.forEach(visit);
  return [...result.values()];
};

export const read = (
  catalog: Catalog,
  slug: string,
  view: View = "human",
  renderer: Renderer = render,
): string => {
  const skill = resolve(catalog, [slug]).at(-1);
  if (skill === undefined) throw new Error("Select a skill");
  return renderer(skill, view);
};
