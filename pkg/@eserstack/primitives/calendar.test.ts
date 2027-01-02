// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as calendar from "./calendar.ts";

nodeTest.test("custom calendar adapters need no runtime loader", () => {
  const input = { expression: "0 9 * * *", afterMs: 0 };
  const adapter: calendar.CalendarAdapter = (req) => ({
    value: req.afterMs + 60000,
  });
  assert.assertEquals(calendar.next(input, adapter), 60000);
  assert.assertEquals(calendar.nextUTC(input, adapter), 60000);
  assert.assertThrows(
    () => calendar.next({ ...input, timeZone: "Invalid/Zone" }, adapter),
    calendar.CalendarError,
  );
  assert.assertThrows(
    () =>
      calendar.next(
        { ...input, timeZone: "Asia/Kathmandu" },
        ({ afterMs }) => ({ value: afterMs }),
      ),
    calendar.CalendarError,
  );
  assert.assertThrows(
    () => calendar.next(input, () => ({ error: "bad schedule", value: null })),
    calendar.CalendarError,
  );
});
