// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as retry from "./response-retry.ts";
nodeTest.test("classify refusal bodies and cap Retry-After", async () => {
  const waits: number[] = [];
  const response = await retry.requestWithPolicy({
    attempts: 3,
    maxDelayMs: 50,
    signal: new AbortController().signal,
    now: () => 0,
    wait: (ms) => {
      waits.push(ms);
      return Promise.resolve();
    },
    request: (attempt) =>
      Promise.resolve(
        new Response(attempt === 1 ? "limit" : "deny", {
          status: 403,
          headers: { "Retry-After": "60" },
        }),
      ),
    classify: (_status, data) =>
      new TextDecoder().decode(data) === "limit" ? "retry" : "return",
  });
  assert.assertEquals(waits, [50]);
  assert.assertEquals(await response.text(), "deny");
});
