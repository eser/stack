// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** A host configuration that cannot be built, with the fix in the message. */
export class HostConfigError extends Error {
  override readonly name = "HostConfigError";
}

/** A module map entry that names a module or reference the build lacks. */
export class ModuleMapError extends Error {
  override readonly name = "ModuleMapError";
}
