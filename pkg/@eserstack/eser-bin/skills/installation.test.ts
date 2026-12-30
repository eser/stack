// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as skills from "./mod.ts";

nodeTest.test(
  "installation rejects edited files, traversal and symlinks and rolls back on collision",
  (t) => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "eser-test-"));
    t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
    const store = skills.project(cwd);
    const agent = "---\nname: demo\ndescription: Example\n---\n";
    const skill: skills.Skill = {
      slug: "demo",
      title: "Demo",
      topic: "Test",
      human: "A guide",
      agent,
      summary: "demo",
      source: "local",
      dependencies: [],
      files: { "SKILL.md": agent },
      digests: { "SKILL.md": store.digest(agent) },
    };
    const source = { version: "test", skills: [skill] };
    assert.assertEquals(skills.read(source, "demo"), "A guide");
    const plan = skills.plan(source, ["demo"], store);
    assert.assertFalse(fs.existsSync(path.join(cwd, ".agents")));
    assert.assertThrows(() => store.commit([...plan, ...plan]));
    assert.assertFalse(fs.existsSync(path.join(cwd, ".agents")));
    assert.assertThrows(() =>
      skills.apply(
        { ...source, skills: [{ ...skill, slug: "../escape" }] },
        ["../escape"],
        store,
      ),
    );
    assert.assertThrows(() =>
      skills.plan(
        { ...source, skills: [{ ...skill, dependencies: ["demo"] }] },
        ["demo"],
        store,
      ),
    );
    const file = path.join(cwd, ".agents/skills/demo/SKILL.md");
    skills.apply(source, ["demo"], store);
    assert.assertEquals(
      skills.apply(source, ["demo"], store)[0]?.action,
      "unchanged",
    );
    fs.writeFileSync(file, "local");
    assert.assertThrows(() => skills.apply(source, ["demo"], store));
    assert.assertEquals(fs.readFileSync(file, "utf8"), "local");
    fs.renameSync(path.join(cwd, ".agents"), path.join(cwd, "saved"));
    fs.symlinkSync(
      path.join(cwd, "saved"),
      path.join(cwd, ".agents"),
      "junction",
    );
    assert.assertThrows(() => skills.apply(source, ["demo"], store));
  },
);
