// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as fs from "node:fs";
import * as path from "node:path";
import * as crypto from "node:crypto";
import type * as catalog from "../business/catalog.ts";
import type * as install from "../business/installation.ts";

export const bundled: catalog.Source = () =>
  JSON.parse(
    fs.readFileSync(new URL("../catalog.json", import.meta.url), "utf8"),
  ) as catalog.Catalog;

const directory = (dir: string): boolean => {
  const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (stat === undefined) return false;
  if (!stat.isDirectory()) throw new Error("Expected a real directory: " + dir);
  return true;
};

export const project = (cwd: string): install.Store => {
  const root = fs.realpathSync(cwd);
  const agents = path.join(root, ".agents");
  const skills = path.join(agents, "skills");
  return {
    digest: (text) => crypto.hash("sha256", text),
    inspect: (destination, files) => {
      if (!/^\.agents\/skills\/[a-z0-9]+(-[a-z0-9]+)*$/.test(destination))
        throw new Error("Unsafe destination");
      const dir = path.join(root, destination);
      if (!directory(agents) || !directory(skills) || !directory(dir))
        return "install";
      for (const [name, content] of Object.entries(files)) {
        if (!/^(?:SKILL\.md|\.eser\.json|references\/[\w.-]+\.md)$/.test(name))
          throw new Error("Unsafe skill file");
        const file = path.join(dir, name);
        if (!directory(path.dirname(file))) return "conflict";
        const stat = fs.lstatSync(file, { throwIfNoEntry: false });
        if (
          stat?.isFile() !== true ||
          stat.size !== Buffer.byteLength(content) ||
          fs.readFileSync(file, "utf8") !== content
        )
          return "conflict";
      }
      return "unchanged";
    },
    commit: (items) => {
      const dirs: string[] = [];
      const written: string[] = [];
      try {
        for (const parent of [agents, skills])
          if (!directory(parent)) {
            fs.mkdirSync(parent);
            dirs.push(parent);
          }
        for (const item of items) {
          if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.change.slug))
            throw new Error("Unsafe skill slug");
          const dir = path.join(skills, item.change.slug);
          fs.mkdirSync(dir);
          dirs.push(dir);
          for (const name of Object.keys(item.files).sort(
            (a, b) => Number(a === "SKILL.md") - Number(b === "SKILL.md"),
          )) {
            if (
              !/^(?:SKILL\.md|\.eser\.json|references\/[\w.-]+\.md)$/.test(name)
            )
              throw new Error("Unsafe skill file");
            const file = path.join(dir, name);
            const parent = path.dirname(file);
            if (!directory(parent)) {
              fs.mkdirSync(parent);
              dirs.push(parent);
            }
            const fd = fs.openSync(file, "wx");
            written.push(file);
            try {
              fs.writeFileSync(fd, item.files[name] ?? "");
            } finally {
              fs.closeSync(fd);
            }
          }
        }
      } catch (error) {
        const errors: unknown[] = [error];
        for (const file of written.reverse())
          try {
            fs.unlinkSync(file);
          } catch (cause) {
            errors.push(cause);
          }
        for (const dir of dirs.reverse())
          try {
            fs.rmdirSync(dir);
          } catch (cause) {
            errors.push(cause);
          }
        throw new AggregateError(errors, "Could not install skills in " + root);
      }
    },
  };
};
