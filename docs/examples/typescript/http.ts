// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as assert from "eser/core/test-kit/assert";
import * as http from "eser/core/http";
import * as client from "eser/core/httpclient";
const waits: number[] = [];
const response = await client.requestWithPolicy({
  attempts: 2,
  maxDelayMs: 50,
  signal: new AbortController().signal,
  now: () => 0,
  wait: (ms) => {
    waits.push(ms);
    return Promise.resolve();
  },
  request: (attempt) =>
    Promise.resolve(
      attempt === 1
        ? new Response("busy", {
            status: 429,
            headers: { "Retry-After": "60" },
          })
        : new Response("ok"),
    ),
  classify: (status) => (status === 429 ? "retry" : "return"),
});
assert.assertEquals(waits, [50]);
assert.assertEquals(await response.text(), "ok");
assert.assertEquals(http.assets.encodings("gzip;q=0, *;q=1"), [
  "br",
  "identity",
]);

const payload = new TextEncoder().encode(
  JSON.stringify({
    "csp-report": {
      "effective-directive": "script-src",
      "blocked-uri": "https://assets.test/script?id=1",
      "document-uri": "https://app.test/orders",
    },
  }),
);
assert.assertEquals(http.reports.parseReports(payload), [
  {
    directive: "script-src",
    blocked: "https://assets.test",
    page: "https://app.test",
  },
]);
