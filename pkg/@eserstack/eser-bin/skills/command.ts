// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as process from "node:process";
import * as streams from "@eserstack/streams";
import * as flags from "@eserstack/shell/args/flags";
import * as tui from "@eserstack/shell/tui/prompts";
import type * as cli from "../dispatch.ts";
import * as skills from "./mod.ts";

const views = ["human", "agent", "all"] as const;

/** Style headings and code fences only for a human terminal. */
export const terminalRenderer: skills.Renderer = (skill, view) => {
  const ansi = streams.renderers.ansi();
  if (view === "agent") return skill.agent;
  let code = false;
  const guide = skill.human
    .split("\n")
    .map((line) => {
      if (line.startsWith("```")) {
        code = !code;
        return ansi.render([streams.span.dim(line)]);
      }
      if (code) return ansi.render([streams.span.cyan(line)]);
      if (/^#{1,6} /.test(line))
        return ansi.render([streams.span.bold(line.replace(/^#+ /, ""))]);
      return line;
    })
    .join("\n");
  return view === "all" ? guide + "\n\n" + skill.agent : guide;
};

const pick = async (
  catalog: skills.Catalog,
  operation: string,
  ctx: tui.TuiContext,
): Promise<string[]> => {
  const filter = await tui.text(ctx, {
    message: "Filter skills (Enter for all)",
  });
  if (tui.isCancel(filter)) return [];
  const options = catalog.skills
    .filter((s) =>
      (s.slug + " " + s.summary + " " + s.title)
        .toLowerCase()
        .includes(filter.toLowerCase()),
    )
    .map((s) => ({ label: s.slug, value: s.slug, hint: s.summary }));
  if (options.length === 0)
    throw new Error("No matching skills. Run eser skills list.");
  if (operation === "read") {
    const slug = await tui.select(ctx, { message: "Read a skill", options });
    return tui.isCancel(slug) ? [] : [slug];
  }
  const selected = await tui.multiselect(ctx, {
    message: "Choose skills with Space, then press Enter",
    options,
  });
  return tui.isCancel(selected) ? [] : selected;
};

export const command: cli.Command = async (args, out) => {
  const [operation, ...rest] = args;
  if (operation === undefined || operation === "--help") {
    out.writeln(
      "eser skills list | read [slug] [--view human|agent|all] | install [slugs...] [--dry-run|--yes] [--json]",
    );
    return 0;
  }
  if (operation !== "list" && operation !== "read" && operation !== "install")
    throw new Error("Use eser skills list, read or install.");
  const options: Record<string, flags.ArgOption> = {
    json: { type: "boolean" },
  };
  if (operation === "read")
    options["view"] = { type: "string", default: "human" };
  if (operation === "install") {
    options["dry-run"] = { type: "boolean" };
    options["yes"] = { type: "boolean" };
  }
  const { values, positionals } = flags.parseArgs(rest, { options });
  for (const key of Object.keys(values))
    if (!Object.hasOwn(options, key))
      throw new Error("Unknown option --" + key);
  const json = values["json"] === true;
  const interactive =
    !json && process.stdin.isTTY === true && process.stdout.isTTY === true;
  const catalog = skills.bundled();
  const { version } = catalog;
  if (operation === "list") {
    if (positionals.length !== 0)
      throw new Error("Use eser skills list without a slug.");
    const store = skills.project(process.cwd());
    const records = catalog.skills.map(({ slug, title, topic, summary }) => {
      const action = skills.plan(catalog, [slug], store).at(-1)?.change.action;
      return {
        slug,
        title,
        topic,
        summary,
        views,
        status: action === "install" ? "available" : action,
      };
    });
    if (json) out.writeln(JSON.stringify({ version, skills: records }));
    else {
      let previous = "";
      for (const item of records) {
        if (item.topic !== previous) {
          out.writeln(item.topic);
          previous = item.topic;
        }
        out.writeln(
          `  ${item.slug}  ${item.title} [${item.status}]\n    ${item.summary} (human, agent, all)`,
        );
      }
    }
    return 0;
  }
  if (positionals.length === 0 && !interactive)
    throw new Error("Specify a skill from eser skills list.");
  const ctx = interactive ? tui.createTuiContext() : null;
  const slugs =
    positionals.length === 0 && ctx !== null
      ? await pick(catalog, operation, ctx)
      : positionals;
  if (slugs.length === 0) return 0;
  if (operation === "read") {
    const view = views.find((value) => value === values["view"]);
    const slug = slugs[0];
    if (view === undefined || slug === undefined || slugs.length !== 1)
      throw new Error("Use eser skills read <slug> --view human|agent|all");
    const renderer =
      interactive &&
      process.env["NO_COLOR"] === undefined &&
      process.env["TERM"] !== "dumb"
        ? terminalRenderer
        : skills.render;
    const text = skills.read(catalog, slug, view, renderer);
    out.write(
      json ? JSON.stringify({ slug, version, view, text }) + "\n" : text,
    );
    return 0;
  }
  const dryRun = values["dry-run"] === true;
  const yes = values["yes"] === true && positionals.length > 0;
  if (!dryRun && !yes && ctx === null)
    throw new Error("Use --dry-run or --yes without a terminal.");
  const store = skills.project(process.cwd());
  const plan = skills.plan(catalog, slugs, store);
  const changes = plan.map((item) => item.change);
  if (!json) {
    for (const { change, files } of plan) {
      out.writeln(
        change.action +
          " " +
          change.destination +
          (slugs.includes(change.slug) ? "" : " (dependency)"),
      );
      out.writeln("  " + Object.keys(files).sort().join(", "));
    }
    await out.flush();
  }
  if (!dryRun) {
    if (
      !yes &&
      ctx !== null &&
      (await tui.confirm(ctx, {
        message: "Install these skills?",
        initialValue: false,
      })) !== true
    )
      return 0;
    skills.apply(catalog, slugs, store);
  }
  if (json) out.writeln(JSON.stringify({ version, changes, dryRun }));
  return 0;
};
