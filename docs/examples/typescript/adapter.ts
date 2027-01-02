// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as assert from "eser/core/test-kit/assert";
import * as calendar from "eser/core/calendar";
const holiday: calendar.AvailabilityAdapter = (input) =>
  input.from === "2027-01-04" && input.to === input.from
    ? { value: { days: 0, minutes: 0 } }
    : { value: calendar.workingTime(input) };
const monday = {
  from: "2027-01-04",
  to: "2027-01-04",
  week: [[], [{ start: 60, end: 120 }], [], [], [], [], []],
};
assert.assertEquals(calendar.workingTime(monday).minutes, 60);
assert.assertEquals(calendar.workingTime(monday, holiday).minutes, 0);
