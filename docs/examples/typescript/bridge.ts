// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as assert from "eser/core/test-kit/assert";
import * as ajan from "eser/ajan";
import * as json from "eser/formats/json";
import * as calendar from "eser/core/calendar";
import * as resilience from "eser/core/resilience";
for (const options of [{ wasm: false }, { native: false }]) {
  const lib = await ajan.loadEserAjan(options);
  try {
    const validate = ajan.jsonAdapter(lib);
    json.validateJSON({ text: "[]" }, validate);
    assert.assertThrows(
      () => json.validateJSON({ text: '{"a":1,"a":2}' }, validate),
      json.JSONValidationError,
    );
    assert.assertEquals(
      calendar.nextUTC(
        { expression: "0 0 * * *", afterMs: 0 },
        ajan.calendarAdapter(lib),
      ),
      86400000,
    );
    assert.assertEquals(
      resilience.retryDelay(
        { initialMs: 10, capMs: 50, index: 3 },
        ajan.resilienceAdapter(lib),
      ),
      40,
    );
    assert.assertEquals(
      resilience.retryDelay(
        { initialMs: 10, capMs: 50, index: 3, retries: 2 },
        ajan.resilienceAdapter(lib),
      ),
      null,
    );
  } finally {
    lib.close();
  }
}
