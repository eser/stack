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
cp "$root/docs/api/index.json" .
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
import * as resilience from "eser/core/resilience";
let dispatched = 0;
const customRetry = () => { dispatched++; return { value: 17 }; };
const retry = { initialMs: 10, capMs: 50, index: 1 };
assert.assertEquals(resilience.retryDelay(retry, customRetry), 17);
assert.assertThrows(() => resilience.retryDelay(retry, customRetry, AbortSignal.abort()));
assert.assertEquals(dispatched, 1);
import * as cli from "eser/cli";
import * as assets from "eser/cli/assets";
const read = (path) => fs.readFileSync(path, "utf8");
const json = (path) => JSON.parse(read(path));
const manifest = json("node_modules/eser/package.json");
const docsIndex = json("index.json");
assert.assertEquals(Object.keys(manifest.exports).map(key=>"eser"+key.slice(1)).sort(), Object.keys(docsIndex.modules).sort());
import * as bindings from "eser/ajan/ffi/bindings";
assert.assertEquals(Object.fromEntries(Object.entries(bindings.BINDINGS).map(([key,value])=>[key,value.wasm])), docsIndex.bindings);
assert.assertEquals(Object.keys(manifest.dependencies ?? {}), []);
for (const path of ["./ajan/portable", "./core/primitives/calendar", "./core/primitives/resilience", "./core/formats/json"]) {
  assert.assertEquals(manifest.exports[path], undefined);
}
for (const name of Object.keys(manifest.peerDependencies)) {
  assert.assertEquals(manifest.peerDependenciesMeta[name].optional, true);
  assert.assert(!fs.existsSync("node_modules/" + name));
}
const functions = await import("eser/core/functions");
const primitives = await import("eser/core/primitives");
const failure = new Error("offline");
let continued = false;
const result = await functions.run(async function* () {
  yield* primitives.results.fail(failure);
  continued = true;
});
assert.assertEquals(primitives.results.match(result, {
  ok: () => false,
  fail: (error) => error === failure,
}), true);
assert.assertEquals(continued, false);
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
  const file = await assets.acquire(m, component, {
    download: (a) => fs.promises.readFile(process.env.ASSET_DIR + "/" + a.name),
  });
  if (component === "eser") fs.writeFileSync("native-path", file);
}
JS
native=$(cat native-path)
mkdir parity
(
  cd parity
  "$native" skills list --json > go-list.json
  "$native" skills read open-source > go-human.md
  "$native" skills read workflow-practices --view agent --json > go-agent.json
  "$native" skills install workflow-practices --dry-run --json > go-plan.json
  test ! -e .agents
  "$native" skills install workflow-practices --yes --json > go-install.json
  "$native" skills install workflow-practices --yes --json > go-repeated.json
  cmp go-human.md ../human.md
  cmp .agents/skills/workflow-practices/SKILL.md ../.agents/skills/workflow-practices/SKILL.md
  node --input-type=module <<'JS'
import * as fs from "node:fs";
import * as assert from "eser/core/test-kit/assert";
for (const key of ["list", "agent", "plan", "install", "repeated"]) {
  const js = JSON.parse(fs.readFileSync("../" + key + ".json", "utf8"));
  const go = JSON.parse(fs.readFileSync("go-" + key + ".json", "utf8"));
  if (key === "list") {
    assert.assertEquals(go.skills.map(s => [s.slug, s.status]), js.skills.map(s => [s.slug, s.status]));
  } else if (key === "agent") {
    assert.assertEquals(go.text, js.text);
  } else {
    assert.assertEquals(go.changes.map(c => [c.slug, c.action]), js.changes.map(c => [c.slug, c.action]));
  }
}
JS
)
node --experimental-ffi --input-type=module <<'JS'
import * as ajan from "eser/ajan";
import * as calendar from "eser/core/calendar";
import * as graphs from "eser/core/graphs";
import * as transfers from "eser/core/streams";
import * as events from "eser/core/events";
import * as http from "eser/core/http";
import * as httpclient from "eser/core/httpclient";
import * as functions from "eser/core/functions";
import * as resilience from "eser/core/resilience";
import * as json from "eser/formats/json";
import * as assert from "eser/core/test-kit/assert";
import * as vt from "eser/shell/vterm";
import * as workflows from "eser/workflows";
import * as fs from "node:fs";
import * as discovery from "eser/codebase/workspace-discovery";
import * as kit from "eser/kit";
let formats;
for (const options of [{ wasm: false }, { native: false }]) {
  const lib = await ajan.loadEserAjan(options);
  const validate = ajan.jsonAdapter(lib);
  const schedule = ajan.calendarAdapter(lib);
  const window = {from:"2027-01-04", to:"2027-01-04", week:[[],[{start:60,end:120}],[],[],[],[],[]]};
  const graph = {nodes:[{id:"a",duration:2},{id:"b",duration:1}],edges:[{from:"a",to:"b"}]};
  assert.assertEquals(calendar.workingTime(window, ajan.availabilityAdapter(lib)), calendar.workingTime(window));
  assert.assertEquals(graphs.schedule(graph, ajan.scheduleAdapter(lib)), graphs.schedule(graph));
  assert.assertEquals(transfers.multipart.planParts(4,3).length, 2);
  for (const api of [events.projection.replay, http.assets.assetResponse, httpclient.requestWithPolicy, functions.reactor]) {
    assert.assertEquals(typeof api, "function");
  }
  const delay = ajan.resilienceAdapter(lib);
  json.validateJSON({ text: "[]", canonical: true }, validate);
  assert.assertThrows(() => json.validateJSON({ text: '{"x":1,"x":2}' }, validate), json.JSONValidationError);
  assert.assertEquals(calendar.nextUTC({ expression: "0 0 * * *", afterMs: 0 }, schedule), 86400000);
  for (const [timeZone, expression, after, expected, minimumMs] of [
    ["Europe/Istanbul", "0 9 * * MON-FRI", "2026-01-02T06:00Z", "2026-01-05T06:00Z", 0],
    ["Asia/Kathmandu", "0 9 * * *", "2026-01-01T00:00Z", "2026-01-01T03:15Z", 7200000],
    ["America/New_York", "30 2 * * *", "2026-03-08T05:00Z", "2026-03-09T06:30Z", 0],
    ["America/New_York", "30 1 * * *", "2026-11-01T05:30Z", "2026-11-02T06:30Z", 0],
    ["America/New_York", "* * * * *", "2026-11-01T05:59:59.999Z", "2026-11-01T07:00Z", 0],
    ["America/New_York", "* * * * *", "2026-03-08T06:30Z", "2026-03-08T07:30Z", 3600000],
    ["Australia/Lord_Howe", "* * * * *", "2026-10-03T15:29Z", "2026-10-03T15:30Z", 0],
  ]) {
    assert.assertEquals(calendar.next({ timeZone, expression, afterMs: Date.parse(after), minimumMs }, schedule), Date.parse(expected));
  }
  assert.assertEquals(resilience.retryDelay({ initialMs: 10, capMs: 50, index: 3 }, delay), 40);
  assert.assertEquals(resilience.retryDelay({ initialMs: 10, capMs: 50, index: 3, retries: 2 }, delay), null);
  const answer = lib
    .call("formatList")
    .formats.toSorted((a, b) => a.name.localeCompare(b.name));
  if (!formats) {
    const request = {
      root: process.cwd(), dryRun: true, fix: false, args: [], timeoutMs: 5000,
      workflowId: "ci", group: "fast", only: "shell",
      manifest: "workflows:\n  - id: ci\n    on: [test]\n    steps:\n      - shell: {group: fast, command: 'true'}\n      - shell: {group: slow, command: 'false'}\n",
    };
    const response = await workflows.runGoWorkflow(
      (input, signal) => lib.call("workflowRun", input, { signal }),
      request, AbortSignal.timeout(5000),
    );
    assert.assertEquals(response.results[0].steps.length, 1);
    const plan = lib.call("csSyncPlan", {
      resource: { type: "secret", name: "app" }, values: { NAME: "Ada" }, stringOnly: true,
    });
    assert.assertEquals(JSON.parse(plan.result), {data: { NAME: "QWRh" }});
    for (const call of ["postsGetPost", "postsReply"]) {
      const res = await lib.call(call, {handle: "missing", platform: "twitter", id: "1", text: "Hi"});
      assert.assert(res.error);
    }
  }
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
fs.mkdirSync("workspace");
fs.writeFileSync("workspace/package.json", JSON.stringify({workspaces:["z","a"]}));
for (const name of ["z","a"]) {
  fs.mkdirSync("workspace/" + name);
  fs.writeFileSync("workspace/" + name + "/package.json", JSON.stringify({name, private: name==="z", extra: true}));
}
const members = await discovery.discoverWorkspaceMetadata("workspace");
assert.assertEquals(members.map(m => m.name), ["a", "z"]);
assert.assert(members[0].manifest.extra);
assert.assertEquals((await discovery.discoverPackages("workspace")).map(m => m.name), ["a"]);
const recipes = kit.stock.createRecipes();
const registryUrl = process.cwd() + "/workspace/recipes.json";
fs.writeFileSync("workspace/example.txt", "hello");
fs.writeFileSync(registryUrl, JSON.stringify({
  name: "example", description: "offline", author: "test", registryUrl,
  recipes: [{ name: "demo", description: "fixture", language: "go", scale: "project",
    files: [{source: "example.txt", target: "result.txt"}] }],
}));
const listed = await recipes.list({registryUrl, language: "go"});
assert.assertEquals(listed.recipes.map(r => r.name), ["demo"]);
const applied = await recipes.apply({registryUrl, cwd: process.cwd(), recipeName: "demo", dryRun: true});
assert.assertEquals(applied.recipes[0].name, "demo");
assert.assert(!fs.existsSync("result.txt"));
using term = new vt.VTerminal(2, 20);
term.write("Hello");
assert.assertEquals(
  term.activeBuffer.getLine(0).translateToString(true),
  "Hello",
);
JS
mkdir examples
printf %s '{"type":"module"}' > examples/package.json
cp "$root"/docs/examples/typescript/*.ts examples/
"$root/node_modules/.bin/tsc" --ignoreConfig --noEmit --strict --skipLibCheck --module nodenext --target esnext examples/*.ts
for example in examples/*.ts; do
  case "$example" in
    examples/workspace.ts) (cd workspace && node --experimental-ffi "../$example") ;;
    *) node --experimental-ffi "$example" ;;
  esac
done
test -x "$eser"
"$eser" version
"$eser" noskills --help > noskills.txt
grep -q "state-machine orchestrator" noskills.txt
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
