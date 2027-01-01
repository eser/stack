// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Sign the raw assets after compilation. The private key never leaves this process. */
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import * as process from "node:process";
import * as assets from "./assets.ts";

const packages = path.resolve(import.meta.dirname, "..");
const root = path.resolve(packages, "../..");
const temp = path.join(root, "etc/temp");
const version = fs.readFileSync(path.join(root, "VERSION"), "utf8").trim();
const host = process.platform + "-" + process.arch;
const release = process.argv.includes("--release-assets");
const staged = process.argv.includes("--staged-host");
if (release && staged)
  throw new Error("Choose either staged host or release assets");
const data: assets.Asset[] = [];
const output = path.join(temp, "eser-assets");
fs.mkdirSync(output, { recursive: true });

for (const directory of fs.readdirSync(packages).sort()) {
  const match =
    /^(eser|noskills|ajan)-((?:linux|darwin)-(?:arm64|x64)|win32-x64|wasm)$/.exec(
      directory,
    );
  if (match === null) continue;
  const target = match[2] ?? "";
  if (!release && target !== host && target !== "wasm") continue;
  const component = target === "wasm" ? "wasm" : (match[1] as assets.Component);
  const [file] = JSON.parse(
    fs.readFileSync(path.join(packages, directory, "package.json"), "utf8"),
  ).files as string[];
  if (file === undefined || path.basename(file) !== file)
    throw new Error("Check platform manifest " + directory);
  const name = component + "-v" + version + "-" + target + "-" + file;
  const local =
    component === "wasm"
      ? path.join(packages, "ajan/dist/wasi", file)
      : component === "ajan"
        ? path.join(
            packages,
            "ajan/dist",
            target
              .replace("arm64", "aarch64")
              .replace("x64", "x86_64")
              .replace("win32", "windows")
              .split("-")
              .reverse()
              .join("-"),
            file,
          )
        : staged
          ? path.join(packages, directory, file)
          : path.join(temp, "eser-host", file);
  const bytes = fs.readFileSync(
    release ? path.join(packages, directory, file) : local,
  );
  data.push({
    target,
    component,
    name,
    size: bytes.length,
    sha256: crypto.hash("sha256", bytes),
  });
  fs.writeFileSync(path.join(output, name), bytes);
}

if (data.length !== (release ? 16 : 4))
  throw new Error("Incomplete native asset matrix");
const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
const key = publicKey.export({ format: "pem", type: "spki" }).toString();
const payload = JSON.stringify({ version, assets: data });
const signed = {
  payload,
  signature: crypto
    .sign(null, Buffer.from(payload), privateKey)
    .toString("base64"),
};
assets.verify(signed, key, version);
const dest = path.join(temp, "eser-candidate/dist/eser-bin");
fs.writeFileSync(path.join(dest, "assets.json"), JSON.stringify(signed));
// The candidate embeds this public key in package.json, separate from the signed payload.
process.stdout.write(key);
