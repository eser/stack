#!/bin/sh
# Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

# Print publish or skip. Only the workflow holds registry credentials.
set -eu
archive=$1
expected=$2
mode=$3
version=$(cat VERSION)
node --input-type=module - "$archive" "$expected" "$mode" "$version" <<'JS'
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as child from "node:child_process";
import * as assets from "./pkg/@eserstack/eser-bin/assets.ts";

const [archive, expected, mode, version] = process.argv.slice(2);
const bytes = fs.readFileSync(archive);
const sha = crypto.hash("sha512", bytes);
if (sha !== expected) throw Error("Tested archive changed");
const read = (file) =>
  child.execFileSync("tar", ["-xOf", archive, "package/" + file], {
    encoding: "utf8",
  });
const pkg = JSON.parse(read("package.json"));
if (pkg.name !== "eser" || pkg.version !== version)
  throw Error("Wrong package");
const manifest = assets.verify(
  JSON.parse(read("dist/eser-bin/assets.json")),
  read("dist/eser-bin/assets.pem"),
  version,
);
const integrity = "sha512-" + Buffer.from(sha, "hex").toString("base64");
const verify = async (load, remote) => {
  for (const asset of manifest.assets) {
    const data = await load(asset);
    if (
      data.length !== asset.size ||
      crypto.hash("sha256", data) !== asset.sha256
    )
      throw Error("Invalid asset " + asset.name);
  }
  const existing = await remote();
  if (existing === null) return "publish";
  if (existing !== integrity) throw Error("Registry integrity mismatch");
  return "skip";
};
if (mode === "rehearse") {
  const load = (asset) =>
    fs.promises.readFile("etc/temp/eser-assets/" + asset.name);
  let writes = 0,
    stored = null;
  const attempt = async (get = load) => {
    if ((await verify(get, async () => stored)) === "publish") {
      writes++;
      stored = integrity;
    }
  };
  const reject = async (operation, reason) => {
    try {
      await operation();
    } catch (error) {
      if (error.message.startsWith(reason)) return;
      throw error;
    }
    throw Error("Expected failure: " + reason);
  };
  await reject(() => attempt(async () => Buffer.alloc(0)), "Invalid asset");
  if (writes !== 0) throw Error("Published before asset verification");
  await attempt();
  await attempt();
  stored = "different";
  await reject(() => attempt(), "Registry integrity mismatch");
  if (writes !== 1) throw Error("Unexpected publication count");
  console.log("Rehearsal passed with one simulated write");
} else if (mode === "remote") {
  if (manifest.assets.length !== 16) throw Error("Incomplete release");
  const load = async (asset) => {
    const response = await fetch(
      "https://github.com/eser/stack/releases/download/v" +
        version +
        "/" +
        asset.name,
      { signal: AbortSignal.timeout(90000) },
    );
    if (!response.ok) throw Error(asset.name + " status " + response.status);
    return new Uint8Array(await response.arrayBuffer());
  };
  const remote = async () => {
    const response = await fetch("https://registry.npmjs.org/eser/" + version, {
      signal: AbortSignal.timeout(30000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw Error("Registry status " + response.status);
    const data = await response.json();
    if (!data.dist?.integrity) throw Error("Missing integrity");
    return data.dist.integrity;
  };
  console.log(await verify(load, remote));
} else throw Error("Unknown publication mode");
JS
