// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Local start minute inclusive and end minute exclusive, between 0 and 1440. */
export type Shift = { readonly start: number; readonly end: number };
/** Inclusive civil dates, seven Sunday-first shift lists and dated exclusions. */
export type WorkWindow = {
  readonly from: string;
  readonly to: string;
  readonly week: readonly (readonly Shift[])[];
  readonly exclusions?: Readonly<Record<string, readonly Shift[]>>;
};
/** Count of dates with work and the sum of available wall-clock minutes. */
export type Availability = { readonly days: number; readonly minutes: number };
/** Synchronous working-time implementation provided by the caller. */
export type AvailabilityAdapter = (input: WorkWindow) => {
  readonly value: Availability | null;
  readonly error?: string;
};
const civilDay = (date: string) => {
  const value = Date.parse(date + "T00:00:00Z");
  if (!Number.isFinite(value) || date.length !== 10)
    throw new RangeError("Invalid civil date");
  if (new Date(value).toISOString().slice(0, 10) !== date)
    throw new RangeError("Invalid civil date");
  return value;
};
const mark = (mask: Uint8Array, shifts: readonly Shift[], flag: number) => {
  if (shifts.length > 1440) throw new RangeError("Too many shifts");
  for (const { start, end } of shifts) {
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      start >= end ||
      end > 1440
    )
      throw new RangeError("Invalid shift");
    mask.fill(flag, start, end);
  }
  return mask;
};
// Input dates are already in the caller's local calendar. Count wall-clock minutes.
/** Union shifts and subtract exclusions over at most 3660 dates, without DST conversions. */
export const workingTime = (
  input: WorkWindow,
  adapter?: AvailabilityAdapter,
): Availability => {
  if (adapter !== undefined) {
    const answer = adapter(input);
    if (answer.value === null)
      throw new RangeError(answer.error ?? "Invalid calendar");
    return answer.value;
  }
  const from = civilDay(input.from);
  const to = civilDay(input.to);
  const day = 86400000;
  const exceptions = Object.entries(input.exclusions ?? {});
  if (
    from > to ||
    to - from >= 3660 * day ||
    exceptions.length > 3660 ||
    input.week.length !== 7
  )
    throw new RangeError("Invalid calendar");
  const week = input.week.map((shifts) =>
    mark(new Uint8Array(1440), shifts, 1),
  );
  const exclusions = new Map(
    exceptions.map(([key, shifts]) => [
      civilDay(key),
      mark(new Uint8Array(1440), shifts, 1),
    ]),
  );
  let minutes = 0;
  let days = 0;
  for (let d = from; d <= to; d += day) {
    const mask = week[new Date(d).getUTCDay()];
    if (mask === undefined) throw new RangeError("Missing weekday");
    const off = exclusions.get(d);
    const before = minutes;
    for (const [i, value] of mask.entries())
      if (off?.[i] !== 1) minutes += value;
    if (minutes > before) days++;
  }
  return { days, minutes };
};
