// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Stage the single npm distribution without changing workspace manifests. */
/* oxlint-disable no-console */
import * as crossRuntime from "../../pkg/@eserstack/standards/cross-runtime/mod.ts";
import * as migration from "./eser-inventory.ts";

const { fs, path, exec } = crossRuntime.runtime;
const temp = path.join(migration.root, "etc/temp");
const stage = path.join(temp, "eser-candidate");
const testKit = path.join(temp, "m10-test-kit");
const sizeLimit = 1478174;
type Target = {
  readonly types: string;
  readonly import: string;
  readonly default: string;
};
type Exports = Record<string, Target | string>;

export const rewrite = (source: string, map: migration.Inventory): string =>
  source.replace(
    /(["'`])(@eserstack\/[\w./-]+)\1/g,
    (literal: string, quote: string, name: string) => {
      const mapped = map.imports[name];
      return mapped === undefined
        ? literal
        : quote + mapped.destination + quote;
    },
  );

export const expose = (exports: Exports, name: string, file: string): void => {
  const key = name === "eser" ? "." : "." + name.slice(4);
  if (Object.hasOwn(exports, key))
    throw new Error(`Duplicate public path ${name}`);
  exports[key] = {
    types: file.replace(/\.js$/, ".d.ts"),
    import: file,
    default: file,
  };
};

const run = async (
  cmd: string,
  args: string[],
  cwd: string,
): Promise<string> => {
  const result = await exec.spawn(cmd, args, {
    cwd,
    stdout: "piped",
    stderr: "piped",
    signal: AbortSignal.timeout(180000),
  });
  if (!result.success) {
    const decoder = new TextDecoder();
    throw new Error(
      `${cmd} exited with ${result.code}: ${decoder.decode(result.stderr)}${decoder.decode(result.stdout)}`,
    );
  }
  return new TextDecoder().decode(result.stdout);
};

const walk = async function* (
  dir: string,
  prefix = "",
): AsyncGenerator<string> {
  for await (const entry of fs.readDir(path.join(dir, prefix))) {
    const file = prefix + entry.name;
    if (entry.isDirectory) yield* walk(dir, file + "/");
    else if (entry.isFile) yield file;
  }
};

const put = async (file: string, source: string): Promise<void> => {
  const destination = path.join(stage, file);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeTextFile(destination, source);
};

const emitKit = async (): Promise<void> => {
  const dir = path.join(migration.packages, "test-kit");
  if (await fs.exists(testKit)) await fs.remove(testKit, { recursive: true });
  await run(
    "node",
    [
      "node_modules/typescript/bin/tsc",
      "--ignoreConfig",
      "--module",
      "nodenext",
      "--target",
      "esnext",
      "--types",
      "node",
      "--skipLibCheck",
      "--declaration",
      "--rewriteRelativeImportExtensions",
      "--rootDir",
      dir,
      "--outDir",
      testKit,
      ...["assert", "capture", "leaks", "mock"].map((file) =>
        path.join(dir, file + ".ts"),
      ),
    ],
    migration.root,
  );
};

const stagePackage = async (
  entry: migration.Entry,
  map: migration.Inventory,
  entries: Exports,
): Promise<void> => {
  const { directory, manifest } = entry;
  const dir =
    directory === "test-kit"
      ? testKit
      : path.join(migration.packages, directory, "dist");
  const base = map.imports[manifest.name]?.destination;
  const files = new Set<string>();
  // Stream the emit one file at a time to bound memory for large declarations.
  for await (const file of walk(dir)) {
    if (!/\.(js|d\.ts|json)$/.test(file)) continue;
    if (file.startsWith("wasm/profile-parity-server.worker.")) continue;
    if (directory === "eser-bin" && /^(eser|prepare-assets)\./.test(file))
      continue;
    const prefix = "./dist/" + directory + "/";
    files.add(file);
    await put(
      prefix + file,
      rewrite(await fs.readTextFile(path.join(dir, file)), map),
    );
    if (base !== undefined && file.endsWith(".js")) {
      const suffix = file.slice(0, -3).replace(/^domain\//, "business/");
      // An explicit destination takes precedence over the source directory.
      const name =
        map.imports[manifest.name + "/" + suffix]?.destination ??
        base + "/" + suffix;
      const existing = entries["." + name.slice(4)];
      if (
        existing !== undefined &&
        (typeof existing === "string" || existing.import !== prefix + file)
      )
        throw new Error("Conflicting public path " + name);
      if (existing === undefined) expose(entries, name, prefix + file);
    }
  }
  for (const [name, target] of Object.entries(map.imports)) {
    if (!target.source.startsWith(directory + "/")) continue;
    const file = target.source
      .slice(directory.length + 1)
      .replace(/\.tsx?$/, ".js");
    if (!files.has(file) || !files.has(file.replace(/\.js$/, ".d.ts")))
      throw new Error(`Build ${name} before staging ${file}`);
  }
};

const main = async (): Promise<void> => {
  const map = await migration.inventory();
  const workspace = map.workspace;
  const version = (
    await fs.readTextFile(path.join(migration.root, "VERSION"))
  ).trim();
  const entries: Exports = {};
  const peers: Record<string, string> = {};
  if (await fs.exists(stage)) await fs.remove(stage, { recursive: true });
  await emitKit();
  for (const { destination, source } of Object.values(map.imports)) {
    expose(entries, destination, "./dist/" + source.replace(/\.tsx?$/, ".js"));
  }
  const libraries = workspace.filter(
    ({ manifest, directory }) =>
      manifest.exports !== undefined || directory === "eser-bin",
  );
  for (const { manifest } of libraries) {
    if (manifest.version !== version)
      throw new Error(`Version mismatch for ${manifest.name}`);
    for (const [name, range] of Object.entries({
      ...manifest.dependencies,
      ...manifest.peerDependencies,
    })) {
      if (range.startsWith("workspace:")) continue;
      if (peers[name] === undefined || range.startsWith("~"))
        peers[name] = range;
    }
  }
  // Keep a single writer for the public path table.
  for (const entry of libraries) {
    // oxlint-disable-next-line no-await-in-loop
    await stagePackage(entry, map, entries);
  }
  // The React bundler copies these source modules into the application.
  const react = path.join(migration.packages, "laroux-react");
  const bootstrap = path.join(react, "client/bootstrap");
  const sources = [
    "client.ts",
    "protocol.ts",
    "runtime/image/fallback.ts",
    "runtime/navigation/link-navigation.ts",
  ];
  for await (const file of walk(bootstrap)) {
    if (file.endsWith(".ts") && !file.endsWith(".test.ts"))
      sources.push("client/bootstrap/" + file);
  }
  await Promise.all(
    sources.map(
      async (file) =>
        await put(
          "dist/laroux-react/" + file,
          rewrite(await fs.readTextFile(path.join(react, file)), map),
        ),
    ),
  );
  const release =
    crossRuntime.runtime.process.args.includes("--release-assets");
  // Preflight has already compiled and extracted the release CLI archives.
  // A standalone smoke test still builds the host tools from this checkout.
  const staged = crossRuntime.runtime.process.args.includes("--staged-host");
  if (staged && release)
    throw new Error("Choose either staged host or release assets");
  if (!release && !staged) {
    await fs.mkdir(path.join(temp, "eser-host"), { recursive: true });
    await Promise.all(
      ["eser", "noskills"].map((command) =>
        run(
          "go",
          [
            "build",
            "-ldflags",
            "-X main.version=" + version,
            "-o",
            path.join(
              temp,
              "eser-host",
              command + (path.sep === "\\" ? ".exe" : ""),
            ),
            "./cmd/" + command,
          ],
          migration.root,
        ),
      ),
    );
  }
  const eserAssetPublicKey = await run(
    "node",
    [
      "pkg/@eserstack/eser-bin/prepare-assets.ts",
      ...(release ? ["--release-assets"] : []),
      ...(staged ? ["--staged-host"] : []),
    ],
    migration.root,
  );
  expose(entries, "eser/cli/assets", "./dist/eser-bin/assets.js");
  const catalog = await run(
    "go",
    ["run", "./cmd/eser", "codebase", "dist", "skills"],
    migration.root,
  );
  if (JSON.parse(catalog).version !== version)
    throw new Error("Skill snapshot version mismatch");
  await put("dist/eser-bin/skills/catalog.json", catalog);
  for (const sub of [
    "mod",
    "business/catalog",
    "business/installation",
    "adapters/project",
    "command",
  ]) {
    expose(
      entries,
      sub === "mod" ? "eser/skills" : "eser/skills/" + sub,
      "./dist/eser-bin/skills/" + sub + ".js",
    );
  }
  expose(entries, "eser/cli/main", "./dist/eser-bin/candidate.js");
  expose(entries, "eser/cli", "./dist/eser-bin/dispatch.js");
  expose(entries, "eser/ai/business/completion", "./dist/ai/model.js");
  expose(entries, "eser", "./dist/mod.js");
  expose(entries, "eser/core", "./dist/core.js");
  const core =
    [
      "primitives",
      "functions",
      "fp",
      "events",
      "streams",
      "calendar",
      "resilience",
    ]
      .map((name) => `export * as ${name} from "eser/core/${name}";`)
      .join("\n") + "\n";
  const mainSource = `export const version = "${version}";\n`;
  await Promise.all([
    put("dist/mod.js", mainSource),
    put("dist/mod.d.ts", mainSource),
    put("dist/core.js", core),
    put("dist/core.d.ts", core),
  ]);
  const manifest = {
    name: "eser",
    engines: { node: ">=26.9" },
    description: "Eser libraries, CLI and skills for people and agents",
    version,
    type: "module",
    license: "Apache-2.0",
    repository: { type: "git", url: "git+https://github.com/eser/stack.git" },
    bin: { eser: "./dist/eser-bin/candidate.js" },
    exports: entries,
    eserAssetPublicKey,
    peerDependencies: peers,
    peerDependenciesMeta: Object.fromEntries(
      Object.keys(peers).map((name) => [name, { optional: true }]),
    ),
  };
  await put("package.json", JSON.stringify(manifest, null, 2) + "\n");
  await put(
    "LICENSE",
    await fs.readTextFile(path.join(migration.root, "LICENSE")),
  );
  await run("pnpm", ["pack", "--pack-destination", temp], stage);
  const archive = path.join(temp, `eser-${version}.tgz`);
  const size = (await fs.stat(archive)).size;
  console.log(
    `${archive}: ${Object.keys(entries).length} paths, ${size} bytes`,
  );
  if (size > sizeLimit) throw new Error(`Candidate exceeds ${sizeLimit} bytes`);
};
if (import.meta.main) {
  // oxlint-disable-next-line node/no-top-level-await
  await main();
}
