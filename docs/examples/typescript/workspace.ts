// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as discovery from "eser/codebase/workspace-discovery";
import * as assert from "eser/core/test-kit/assert";

// Run from the root of a workspace with at least one public package.
const members = await discovery.discoverWorkspaceMetadata();
const publicNames = members
  .filter((member) => member.manifest.private !== true)
  .map((member) => member.name);
assert.assert(publicNames.length > 0);
assert.assert(publicNames.every((name) => name.length > 0));
