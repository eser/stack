#!/bin/sh
# Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.
set -eu
root=$PWD
scratch=$(mktemp -d)
pack=""
types=""
cleanup() {
  if [ -n "$types" ]; then wait "$types" || true; fi
  if [ -n "$pack" ]; then wait "$pack" || true; fi
  rm -rf "$scratch"
}
trap cleanup EXIT
tool=${1:-$scratch/tool}
if [ "$#" -eq 0 ]; then go build -o "$tool" ./cmd/eser; fi
"$tool" kit add laroux-app --registry "$root/.eser/recipes.json" --cwd "$scratch" --no-install --var project_name=laroux-smoke
node --input-type=module - "$scratch" <<\EOF
import * as fs from "node:fs";
const dir = process.argv[2];
const m = JSON.parse(fs.readFileSync("etc/temp/eser-candidate/package.json"));
const deps = {
  ...m.peerDependencies,
  eser: "file:" + process.cwd() + "/etc/temp/eser-" + m.version + ".tgz",
  "@types/node": "^26.6.6",
  "@types/react": "^19.3.0",
  "@types/react-dom": "^19.3.0",
  "@types/semver": "^7.8.0",
};
const p = JSON.parse(fs.readFileSync(dir + "/package.json"));
p.packageManager = JSON.parse(fs.readFileSync("package.json")).packageManager;
p.dependencies = { ...p.dependencies, ...deps };
fs.writeFileSync(dir + "/package.json", JSON.stringify(p));
EOF
"$tool" codebase dist inventory > "$scratch/map.json"
find "$scratch/src" "$scratch/laroux.config.ts" -type f \( -name '*.ts' -o -name '*.tsx' \) -print | while IFS= read -r file; do
  "$tool" codebase dist migrate-eser --map "$scratch/map.json" --file "$file" > "$file.new"
  mv "$file.new" "$file"
done
cd "$scratch"
# Keep the project, lockfile and installed modules fresh. Only the macOS
# smoke job supplies persistent registry metadata and a content store.
if [ -n "${ESER_PEER_CACHE:-}" ]; then
  install_peers() {
    pnpm install --ignore-scripts "$1" \
      --store-dir "$ESER_PEER_CACHE/store" --cache-dir "$ESER_PEER_CACHE/metadata"
  }
  # The weekly archive includes metadata for floating ranges. Keep the
  # generated app and the local candidate fresh even on an offline hit.
  if [ ! -f "$ESER_PEER_CACHE.tar" ] || ! install_peers --offline; then
    install_peers --prefer-offline
  fi
  if [ ! -f "$ESER_PEER_CACHE.tar" ]; then
    # Pack while the app is tested. Exclude per-project data and local
    # tarball paths so replacing eser at the same version is always safe.
    (
      cd "$ESER_PEER_CACHE"
      COPYFILE_DISABLE=1 tar -cf "$ESER_PEER_CACHE.tar" \
        metadata/v*/metadata* store/v*/files store/v*/index.db*
    ) &
    pack=$!
  fi
else
  pnpm install --ignore-scripts --prefer-offline
fi
unset ESER_AJAN_LIB_PATH ESER_AJAN_WASM_PATH
export ESER_OFFLINE=1 ESER_CACHE_DIR="$PWD/cache"
cat > extensions.ts <<'EOF'
import * as ai from "eser/ai";
import * as adapters from "eser/ai/adapters";
import * as assert from "eser/core/test-kit/assert";
import * as bundler from "eser/bundler";
import * as laroux from "eser/laroux/bundler";
import * as workflows from "eser/workflows/registry";
import * as functions from "eser/core/functions";
import * as primitives from "eser/core/primitives";
type User = { readonly id: number; readonly name: string };
type Post = { readonly userId: number; readonly title: string };
const fetchUser = (id: number): primitives.results.Result<User, Error> =>
  primitives.results.ok({ id, name: "Ada" });
const fetchPosts = (userId: number): primitives.results.Result<Post[], Error> =>
  primitives.results.ok([{ userId, title: "Hello" }]);
const result = await functions.run(async function* () {
  const user = yield* fetchUser(1);
  const posts = yield* fetchPosts(user.id);
  return { user, posts };
});
assert.assertEquals(primitives.results.match(result, {
  ok: (value) => value.posts.length,
  fail: () => -1,
}), 1);
const plugin: bundler.BundlerPlugin = {
  name: "external",
  setup(build) {
    build.onResolve({ filter: /^fixture$/ }, () => ({
      path: "fixture",
      external: true,
    }));
  },
};
assert.assertEquals(plugin.name, "external");
const framework: laroux.FrameworkPlugin = {
  ...laroux.noopPlugin,
  name: "external",
};
const context = laroux.createBuildContext(
  {
    projectRoot: process.cwd(),
    srcDir: "src",
    distDir: "dist",
  } as laroux.BuildConfig,
  { framework },
);
assert.assertEquals(context.plugin, framework);
const tools = workflows.createRegistry();
tools.register({
  name: "fixture",
  description: "External step",
  run: async () => ({
    name: "fixture",
    passed: true,
    issues: [],
    mutations: [],
    stats: {},
  }),
});
assert.assert(tools.has("fixture"));
const local: ai.ProviderFactory = {
  provider: "local",
  createModel: async (config) => ({
    provider: "local",
    modelId: config.model,
    capabilities: [],
    generateText: async () => {
      throw new Error("offline");
    },
    async *streamText() {},
    close: async () => {},
    getRawClient: () => "custom",
  }),
};
const registry = new ai.Registry({
  factories: [
    local,
    adapters.openaiFactory,
    adapters.anthropicFactory,
    adapters.geminiFactory,
    adapters.vertexaiFactory,
    adapters.ollamaFactory,
    adapters.claudeCodeFactory,
    adapters.kiroFactory,
    adapters.openCodeFactory,
  ],
});
for (const factory of [
  local,
  adapters.openaiFactory,
  adapters.anthropicFactory,
  adapters.geminiFactory,
  adapters.vertexaiFactory,
  adapters.ollamaFactory,
  adapters.claudeCodeFactory,
  adapters.kiroFactory,
  adapters.openCodeFactory,
]) {
  const provider = factory.provider;
  const model = await registry.addModel(provider, {
    provider,
    model: "fixture",
    apiKey: "offline",
    properties: { binPath: process.execPath },
  });
  assert.assertEquals(model.modelId, "fixture");
  await model.close();
}
EOF
node extensions.ts
node --input-type=module <<\EOF
import * as fs from "node:fs";
const keys = Object.keys(
  JSON.parse(fs.readFileSync("node_modules/eser/package.json")).exports,
).map((k) => "eser" + k.slice(1));
fs.writeFileSync(
  "check.ts",
  keys
    .map((k, i) => "import * as m" + i + " from " + JSON.stringify(k) + ";")
    .join("\n"),
);
for (let key of keys) {
  if (/\.worker$|bootstrap\/entry$|\/rsc\/flight-(edge|node)$/.test(key))
    continue;
  try {
    await import(key);
  } catch (error) {
    console.log(key, error.message.slice(0, 130));
    process.exitCode = 1;
  }
}
EOF
node --conditions=react-server --input-type=module -e "import \"eser/laroux/rsc/flight-edge\";import \"eser/laroux/rsc/flight-node\""
check_types() {
  "$root/node_modules/.bin/tsc" --ignoreConfig --module nodenext --target esnext --noEmit --types node,react,react-dom --strict check.ts extensions.ts
}
# The type checker reads the installed package and two generated sources.
# Neither changes while laroux builds and serves the app.
if [ -n "${ESER_PEER_CACHE:-}" ]; then
  check_types &
  types=$!
else
  check_types
fi
node --input-type=module - "$root" <<\EOF
import * as a from "eser/cli/assets";
import * as fs from "node:fs/promises";
const m = a.packaged();
await Promise.all(["ajan", "wasm", "eser", "noskills"].map((component) =>
  a.acquire(m, component, {
    download: (asset) =>
      fs.readFile(process.argv[2] + "/etc/temp/eser-assets/" + asset.name),
  }),
));
EOF
node --run build
test -d dist/client
if find dist/client -name '*.js' -exec grep -El 'node:child_process|dist/eser-bin/|laroux-server/cli' {} + | grep -q .; then exit 1; fi
node --input-type=module <<\EOF
import * as child from "node:child_process";
import * as fs from "node:fs";
import * as net from "node:net";
import * as timers from "node:timers/promises";
for (const mode of ["serve", "dev"]) {
  const srv = net.createServer();
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const port = srv.address().port;
  await new Promise((resolve) => srv.close(resolve));
  const proc = child.spawn(
    "node_modules/.bin/eser",
    ["laroux", mode, "--port", String(port)],
    {
      detached: true,
      stdio: ["ignore", fs.openSync(mode + ".log", "w"), "inherit"],
    },
  );
  try {
    let ready = false;
    for (let i = 0; i < 70; i++) {
      await timers.setTimeout(250);
      if (proc.exitCode !== null) throw Error("early exit " + mode);
      let res = await fetch("http://127.0.0.1:" + port + "/", {
        signal: AbortSignal.timeout(3000),
      }).catch(() => null);
      if (!res) continue;
      let text = await res.text();
      console.log(mode, res.status, text.slice(0, 100));
      if (!res.ok || !text.includes("html")) throw Error(text.slice(0, 600));
      ready = true;
      break;
    }
    if (!ready) throw Error("Timed out " + mode);
  } finally {
    if (proc.exitCode === null) process.kill(-proc.pid, "SIGKILL");
  }
}
EOF
if [ -n "$types" ]; then wait "$types"; types=""; fi
if [ -n "$pack" ]; then wait "$pack"; pack=""; fi
