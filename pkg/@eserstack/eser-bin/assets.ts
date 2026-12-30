// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as process from "node:process";

export type Component = "eser" | "noskills" | "ajan" | "wasm";
export type Asset = {
  readonly component: Component;
  readonly target: string;
  readonly name: string;
  readonly size: number;
  readonly sha256: string;
};
export type Manifest = {
  readonly version: string;
  readonly assets: readonly Asset[];
};
export type Signed = { readonly payload: string; readonly signature: string };
export type Download = (asset: Asset, version: string) => Promise<Uint8Array>;
export type Options = {
  readonly cache?: string;
  readonly target?: string;
  readonly download?: Download;
  readonly offline?: boolean;
};

const maxBytes = 256 * 1024 * 1024;
const digest = (bytes: Uint8Array): string => crypto.hash("sha256", bytes);

const verified = new WeakSet<Manifest>();
export const verify = (
  signed: Signed,
  key: string,
  version: string,
): Manifest => {
  const publicKey = crypto.createPublicKey(key);
  if (
    publicKey.asymmetricKeyType !== "ed25519" ||
    !crypto.verify(
      null,
      Buffer.from(signed.payload),
      publicKey,
      Buffer.from(signed.signature, "base64"),
    )
  )
    throw new Error("Untrusted native manifest signature");
  const manifest = JSON.parse(signed.payload) as Manifest;
  if (
    manifest.version !== version ||
    !/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(version)
  )
    throw new Error("Native manifest version mismatch");
  const keys = new Set<string>();
  for (const asset of manifest.assets) {
    const id = asset.component + "-" + asset.target;
    if (
      !/^(?:(?:eser|noskills|ajan)-(?:(?:darwin|linux)-(?:x64|arm64)|win32-x64)|wasm-wasm)$/.test(
        id,
      ) ||
      keys.has(id) ||
      !asset.name.startsWith(
        asset.component + "-v" + version + "-" + asset.target + "-",
      ) ||
      !/^[a-z0-9_.-]+$/i.test(asset.name) ||
      !Number.isSafeInteger(asset.size) ||
      asset.size < 1 ||
      asset.size > maxBytes ||
      !/^[a-f0-9]{64}$/.test(asset.sha256)
    )
      throw new Error("Check native manifest entry " + id);
    keys.add(id);
  }
  manifest.assets.forEach((asset) => Object.freeze(asset));
  Object.freeze(manifest.assets);
  Object.freeze(manifest);
  verified.add(manifest);
  return manifest;
};

export const packaged = (): Manifest => {
  const read = (file: string): string =>
    fs.readFileSync(new URL(file, import.meta.url), "utf8");
  const pkg = JSON.parse(read("../../package.json")) as {
    readonly eserAssetPublicKey: string;
    readonly version: string;
  };
  return verify(
    JSON.parse(read("./assets.json")) as Signed,
    pkg.eserAssetPublicKey,
    pkg.version,
  );
};

export const downloadRelease: Download = async (asset, version) => {
  const response = await fetch(
    "https://github.com/eser/stack/releases/download/v" +
      version +
      "/" +
      asset.name,
    { signal: AbortSignal.timeout(120000) },
  );
  if (!response.ok || response.body === null)
    throw new Error("Download " + asset.name + " returned " + response.status);
  const bytes = Buffer.alloc(asset.size);
  let offset = 0;
  for await (const part of response.body) {
    if (part.byteLength > bytes.length - offset)
      throw new Error("Unexpected asset size for " + asset.name);
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  return bytes.subarray(0, offset);
};

const select = (
  manifest: Manifest,
  component: Component,
  options: Options,
): { file: string; asset: Asset } => {
  if (!verified.has(manifest))
    throw new Error("Verify the manifest before resolving assets");
  const target =
    component === "wasm"
      ? "wasm"
      : (options.target ?? process.platform + "-" + process.arch);
  const asset = manifest.assets.find(
    (a) => a.target === target && a.component === component,
  );
  if (asset === undefined)
    throw new Error("No verified " + component + " asset for " + target);
  const cache =
    options.cache ??
    process.env["ESER_CACHE_DIR"] ??
    path.join(os.homedir(), ".cache", "eser");
  return {
    file: path.join(cache, manifest.version, target, asset.sha256, asset.name),
    asset,
  };
};

const check = (asset: Asset, data: Uint8Array): void => {
  if (data.byteLength !== asset.size || digest(data) !== asset.sha256)
    throw new Error("Integrity mismatch for " + asset.name);
};

export const cached = (
  manifest: Manifest,
  component: Component,
  options: Options = {},
): string | null => {
  const { file, asset } = select(manifest, component, options);
  const info = fs.lstatSync(file, { throwIfNoEntry: false });
  if (info === undefined) return null;
  if (!info.isFile() || info.size !== asset.size)
    throw new Error("Unsafe cache entry " + file);
  check(asset, fs.readFileSync(file));
  return file;
};

export const acquire = async (
  manifest: Manifest,
  component: Component,
  options: Options = {},
): Promise<string> => {
  const hit = cached(manifest, component, options);
  if (hit !== null) return hit;
  const { file, asset } = select(manifest, component, options);
  if (options.offline === true)
    throw new Error(
      "Missing " + asset.name + ". Run eser prefetch " + component + " online.",
    );
  const data = await (options.download ?? downloadRelease)(
    asset,
    manifest.version,
  );
  check(asset, data);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temporary = file + "." + crypto.randomUUID();
  const fd = fs.openSync(temporary, "wx", 0o700);
  try {
    try {
      fs.writeFileSync(fd, data);
    } finally {
      fs.closeSync(fd);
    }
    try {
      fs.linkSync(temporary, file);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  } finally {
    fs.unlinkSync(temporary);
  }
  const installed = cached(manifest, component, options);
  if (installed === null) throw new Error("Missing cache entry " + file);
  return installed;
};
