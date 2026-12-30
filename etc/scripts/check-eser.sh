#!/bin/sh
# Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

# Exercise exactly the tarball under test outside the workspace, with no peers.
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
version=$(cat "$root/VERSION")
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
unset ESER_AJAN_LIB_PATH ESER_AJAN_WASM_PATH
export ESER_CACHE_DIR="$scratch/cache" ESER_OFFLINE=1
export ASSET_DIR="${1:-$root/etc/temp/eser-assets}"
cd "$scratch"
npm install --ignore-scripts --offline --no-audit --no-fund "$root/etc/temp/eser-$version.tgz"
eser=node_modules/.bin/eser
"$eser" skills list --json > list.json
"$eser" skills read open-source > human.md
"$eser" skills read workflow-practices --view agent --json > agent.json
"$eser" skills install workflow-practices --dry-run --json > plan.json
test ! -e .agents
test ! -e cache
if "$eser" skills install workflow-practices </dev/null; then exit 1; fi
if "$eser" skills read --json </dev/null; then exit 1; fi
if "$eser" skills read unknown </dev/null; then exit 1; fi
"$eser" skills install workflow-practices --yes --json > install.json
"$eser" skills install workflow-practices --yes --json > repeated.json
node --no-strip-types --input-type=module <<'JS'
import * as fs from "node:fs";
import * as assert from "eser/core/test-kit/assert";
import * as skills from "eser/skills";
import * as ai from "eser/ai";
import * as fake from "eser/ajan/ffi/fake";
import * as cli from "eser/cli";
import * as assets from "eser/cli/assets";
const read = (path) => fs.readFileSync(path, "utf8");
const json = (path) => JSON.parse(read(path));
const manifest = json("node_modules/eser/package.json");
assert.assertEquals(Object.keys(manifest.dependencies ?? {}), []);
for (const name of Object.keys(manifest.peerDependencies)) {
  assert.assertEquals(manifest.peerDependenciesMeta[name].optional, true);
  assert.assert(!fs.existsSync("node_modules/" + name));
}
const catalog = skills.bundled();
assert.assertEquals(catalog.version, manifest.version);
assert.assertEquals(
  json("list.json").skills.map((s) => s.slug),
  catalog.skills.map((s) => s.slug),
);
assert.assertEquals(read("human.md"), skills.read(catalog, "open-source"));
assert.assertEquals(
  json("agent.json").text,
  read(".agents/skills/workflow-practices/SKILL.md"),
);
assert.assert(
  json("repeated.json").changes.every((c) => c.action === "unchanged"),
);
const source = () => ({
  ...catalog,
  skills: catalog.skills.map((s) => ({ ...s, title: "custom" })),
});
assert.assertEquals(
  skills.read(source(), "open-source", "human", (s) => s.title),
  "custom",
);
const store = skills.project(".");
const all = catalog.skills.map((s) => s.slug);
skills.apply(catalog, all, store);
for (const slug of all) {
  const text = read(".agents/skills/" + slug + "/SKILL.md");
  assert.assert(text.startsWith("---\n"));
  assert.assertEquals(text, skills.read(catalog, slug, "agent"));
}
const lib = fake.createFakeLibrary({
  calls: { formatList: () => ({ formats: [] }) },
});
assert.assertEquals(lib.call("formatList").formats, []);
lib.close();
const { NoskillsClient } = await import("eser/noskills");
const client = new NoskillsClient(
  { baseUrl: "https://fixture.invalid" },
  async (url, opts) => {
    assert.assertEquals(String(url), "https://fixture.invalid/api/projects");
    assert.assertEquals(opts.method, "GET");
    return Response.json([{ id: "external" }]);
  },
);
assert.assertEquals(await client.listProjects(), [{ id: "external" }]);
const workflow = await import("eser/workflows/registry");
assert.assert(!workflow.createRegistry().has("fixture"));
const bundler = await import("eser/bundler");
assert.assert(typeof bundler.createBundler === "function");
const { openaiFactory } = await import("eser/ai/adapters/openai");
await assert.assertRejects(
  () =>
    openaiFactory.createModel(
      ai.withDefaults({
        provider: "openai",
        model: "offline",
        apiKey: "unused",
      }),
    ),
  Error,
  "openai",
);
const registry = new ai.Registry();
const replacement = { complete: async () => "offline" };
registry.registerFactory({
  provider: "local",
  createModel: async () => replacement,
});
const model = await registry.addModel("test", {
  provider: "local",
  model: "local",
});
assert.assertEquals(await model.complete(), "offline");
assert.assertEquals(
  await cli.dispatch(
    ["custom", "arg"],
    new Map([["custom", async (args) => (args[0] === "arg" ? 7 : 1)]]),
    async () => 2,
  ),
  7,
);
assert.assert(!fs.existsSync("cache"));
assert.assert(!fs.existsSync("node_modules/eser/dist/eser-bin/assets.pem"));
assert.assert(manifest.eserAssetPublicKey.startsWith("-----BEGIN PUBLIC KEY-----"));
const m = assets.packaged();
for (const component of ["ajan", "wasm", "eser", "noskills"]) {
  await assets.acquire(m, component, {
    download: (a) => fs.promises.readFile(process.env.ASSET_DIR + "/" + a.name),
  });
}
JS
node --experimental-ffi --input-type=module <<'JS'
import * as ajan from "eser/ajan";
import * as assert from "eser/core/test-kit/assert";
import * as vt from "eser/shell/vterm";
let formats;
for (const options of [{ wasm: false }, { native: false }]) {
  const lib = await ajan.loadEserAjan(options);
  const answer = lib
    .call("formatList")
    .formats.toSorted((a, b) => a.name.localeCompare(b.name));
  if (formats) {
    assert.assertEquals(answer, formats);
    assert.assertThrows(
      () => lib.call("terminal", { rows: 1, cols: 1 }),
      Error,
      "UNSUPPORTED_IN_WASM",
    );
  }
  formats = answer;
  lib.close();
}
using term = new vt.VTerminal(2, 20);
term.write("Hello");
assert.assertEquals(
  term.activeBuffer.getLine(0).translateToString(true),
  "Hello",
);
JS
"$eser" version
"$eser" noskills --help > noskills.txt
"$eser" prefetch > assets.txt
node --input-type=module <<'JS'
import * as exec from "eser/shell/exec";
import * as assert from "eser/core/test-kit/assert";
import * as fs from "node:fs";
import * as path from "node:path";
const cwd = path.resolve("tty");
fs.mkdirSync(cwd);
const run = async (command, steps) => {
  const p = await exec.spawnPty({
    command: process.execPath,
    args: [path.resolve("node_modules/.bin/eser"), "skills", command],
    cwd,
    cols: 120,
    rows: 45,
  });
  let output = "",
    pending = "";
  const timeout = setTimeout(() => p.kill(), 10000);
  p.onData((chunk) => {
    output += chunk;
    pending += chunk;
    if (steps.length && pending.includes(steps[0][0])) {
      pending = "";
      const [, keys] = steps.shift();
      keys.forEach((key, i) => setTimeout(() => p.write(key), 60 * (i + 1)));
    }
  });
  const code = await p.exitCode;
  clearTimeout(timeout);
  if (code !== 0 || steps.length)
    throw new Error(
      "TTY " + command + " " + code + " " + JSON.stringify(output.slice(-350)),
    );
  return output;
};
await run("install", [["Filter skills", ["\x1b"]]]);
assert.assert(!fs.existsSync(cwd + "/.agents"));
const choose = () => [
  ["Filter skills", ["\r"]],
  ["Choose skills", [" ", "\x1b[B", " ", "\r"]],
];
await run("install", [...choose(), ["Install these skills?", ["\r"]]]);
assert.assert(!fs.existsSync(cwd + "/.agents"));
const install = () =>
  run("install", [...choose(), ["Install these skills?", ["y", "\r"]]]);
await install();
assert.assert(fs.readdirSync(cwd + "/.agents/skills").length >= 2);
assert.assert((await install()).includes("unchanged"));
assert.assert(
  (
    await run("read", [
      ["Filter skills", [..."open-source", "\r"]],
      ["Read a skill", ["\r"]],
    ])
  ).includes("Working in open source"),
);
JS
