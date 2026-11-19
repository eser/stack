#!/usr/bin/env -S node
// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The `noskills` bin of the npm package `noskills`.
 *
 * It runs the Go noskills binary of this machine's platform package
 * (launcher.ts), which answers every command itself.
 *
 * Usage:
 *   npx noskills <command> [options]
 *
 * @module
 */

import * as launcher from "./launcher.ts";

/** The launcher of the Go noskills. */
export const NOSKILLS: launcher.Launcher = {
  command: "noskills",
  platformPackages: {
    "darwin-arm64": "@eserstack/noskills-darwin-arm64",
    "darwin-x64": "@eserstack/noskills-darwin-x64",
    "linux-arm64": "@eserstack/noskills-linux-arm64",
    "linux-x64": "@eserstack/noskills-linux-x64",
    "win32-x64": "@eserstack/noskills-win32-x64",
  },
  source: "cmd/noskills",
};

if (import.meta.main) {
  launcher.main(NOSKILLS, import.meta.url, {});
}
