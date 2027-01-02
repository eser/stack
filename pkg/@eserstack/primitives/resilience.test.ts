// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as resilience from "./resilience.ts";

nodeTest.test(
  "retry cancellation precedes dispatch and null ends retries",
  () => {
    const input = { initialMs: 10, capMs: 20, index: 3 };
    let calls = 0;
    const adapter = () => {
      calls += 1;
      return { value: null };
    };
    assert.assertThrows(() =>
      resilience.retryDelay(input, adapter, AbortSignal.abort()),
    );
    assert.assertEquals(calls, 0);
    assert.assertEquals(resilience.retryDelay(input, adapter), null);
    assert.assertThrows(
      () =>
        resilience.retryDelay(input, () => ({
          value: null,
          error: "bad delay",
        })),
      resilience.RetryError,
    );
  },
);
