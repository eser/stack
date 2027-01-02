// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as reports from "./reports.ts";
nodeTest.test("browser reports never forward paths, queries or samples", () => {
  const encode = (value: unknown) =>
    new TextEncoder().encode(JSON.stringify(value));
  const legacy = {
    "csp-report": {
      "effective-directive": "script-src",
      "blocked-uri": "https://a.test/x?id=1",
      "document-uri": "https://b.test/m",
    },
  };
  const modern = [
    {
      type: "csp-violation",
      body: {
        effectiveDirective: "script-src",
        blockedURL: "https://a.test/a",
        documentURL: "https://b.test/b",
        sample: "secret",
      },
    },
  ];
  const expected = [
    {
      directive: "script-src",
      blocked: "https://a.test",
      page: "https://b.test",
    },
  ];
  assert.assertEquals(reports.parseReports(encode(legacy)), expected);
  assert.assertEquals(reports.parseReports(encode(modern)), expected);
  assert.assertEquals(
    reports.collectReports(
      encode(modern),
      () => false,
      () => {},
    ),
    0,
  );
  assert.assertThrows(() => reports.parseReports(new Uint8Array(65537)));
});
