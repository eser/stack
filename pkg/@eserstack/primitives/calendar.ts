// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** A five-field expression evaluated against UTC calendar fields. */
export interface UTCInput {
  readonly expression: string;
  readonly afterMs: number;
  readonly minimumMs?: number;
}
/** Cron request with an optional IANA zone. UTC is the default. */
export type CalendarInput = UTCInput & { readonly timeZone?: string };
/** Synchronous implementation returning epoch milliseconds, null or an error. */
export type CalendarAdapter = (input: UTCInput) => {
  readonly value: number | null;
  readonly error?: string;
};
/** Invalid schedule, unavailable Temporal support or an adapter failure. */
export class CalendarError extends Error {
  override name = "CalendarError";
}

/** Calculate the next occurrence in epoch milliseconds, or null if none exists. */
export const nextUTC = (
  input: UTCInput,
  adapter: CalendarAdapter,
  signal?: AbortSignal,
): number | null => {
  signal?.throwIfAborted();
  const answer = adapter(input);
  if (answer.error !== undefined) throw new CalendarError(answer.error);
  return answer.value;
};

/** Temporal converts named zones. UTC needs only the supplied calendar adapter. */
export const next = (
  { timeZone = "UTC", ...input }: CalendarInput,
  adapter: CalendarAdapter,
  signal?: AbortSignal,
): number | null => {
  signal?.throwIfAborted();
  const calendar = (afterMs: number, minimumMs?: number) =>
    nextUTC(
      { expression: input.expression, afterMs, minimumMs },
      adapter,
      signal,
    );
  if (timeZone === "UTC") return calendar(input.afterMs, input.minimumMs);
  if (typeof Temporal === "undefined")
    throw new CalendarError("Named time zones require Temporal");
  const minimum = input.minimumMs ?? 0;
  if (
    !Number.isSafeInteger(input.afterMs) ||
    !Number.isSafeInteger(minimum) ||
    minimum < 0 ||
    minimum > 9_223_372_036_854
  )
    throw new CalendarError("Invalid time");
  try {
    // Apply elapsed time on the instant timeline before matching wall-clock fields.
    const firstMs = input.afterMs + Math.max(1, minimum);
    const first =
      Temporal.Instant.fromEpochMilliseconds(firstMs).toZonedDateTimeISO(
        timeZone,
      );
    const end = first.add({ years: 8 }).epochMilliseconds;
    // Encode local fields as UTC for the existing five-field cron evaluator.
    let cursor =
      first.toPlainDateTime().toZonedDateTime("UTC").epochMilliseconds - 1;
    while (true) {
      const ms = calendar(cursor);
      if (ms === null) return null;
      if (ms <= cursor) throw new CalendarError("Adapter did not advance");
      const wall = Temporal.Instant.fromEpochMilliseconds(ms)
        .toZonedDateTimeISO("UTC")
        .toPlainDateTime();
      const candidate = wall.toZonedDateTime(timeZone, {
        disambiguation: "earlier",
      });
      if (candidate.epochMilliseconds >= end) return null;
      // Skip nonexistent minutes and never dispatch the second copy of a repeated minute.
      if (
        candidate.epochMilliseconds >= firstMs &&
        candidate.toPlainDateTime().equals(wall)
      )
        return candidate.epochMilliseconds;
      // Jump over the whole gap or overlap in one bridge round trip.
      const change = candidate.getTimeZoneTransition("next");
      if (change === null) return null;
      const offsetMs =
        Math.max(candidate.offsetNanoseconds, change.offsetNanoseconds) /
        1_000_000;
      cursor = Math.max(ms, change.epochMilliseconds + offsetMs - 1);
    }
  } catch (error) {
    if (error instanceof RangeError && !signal?.aborted)
      throw new CalendarError(error.message);
    throw error;
  }
};

export {
  workingTime,
  type WorkWindow,
  type Shift,
  type Availability,
  type AvailabilityAdapter,
} from "./working-time.ts";
export { capacityPlan, type Capacity, type Allocation } from "./capacity.ts";
