// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Normalized violation containing origins or category labels without browser samples. */
export type Violation = {
  readonly directive: string;
  readonly blocked: string;
  readonly page: string;
};
const origin = (raw: unknown) => {
  if (typeof raw !== "string") return "unknown";
  if (["inline", "eval", "self"].includes(raw)) return raw;
  try {
    const url = new URL(raw);
    return ["https:", "http:"].includes(url.protocol) ? url.origin : "other";
  } catch {
    return "unknown";
  }
};
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
/** Normalize legacy and batched reports, rejecting input over 64 KiB or 32 records. */
export const parseReports = (data: Uint8Array): readonly Violation[] => {
  if (data.length > 65536) throw new RangeError("Report too large");
  const input: unknown = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(data),
  );
  const batch: unknown[] = Array.isArray(input) ? input : [input];
  if (batch.length > 32) throw new RangeError("Too many reports");
  const violations: Violation[] = [];
  for (const report of batch) {
    if (!record(report)) continue;
    const body =
      report["type"] === "csp-violation"
        ? report["body"]
        : report["csp-report"];
    if (!record(body)) continue;
    const directive =
      body["effectiveDirective"] ??
      body["effective-directive"] ??
      body["violated-directive"];
    if (typeof directive !== "string" || !/^[a-z-]{1,64}$/.test(directive))
      continue;
    violations.push({
      directive,
      blocked: origin(body["blockedURL"] ?? body["blocked-uri"]),
      page: origin(
        body["documentURL"] ?? body["document-uri"] ?? report["url"],
      ),
    });
  }
  return violations;
};
/** Emit admitted violations until the first refusal and return the delivered count. */
export const collectReports = (
  input: Uint8Array,
  admit: () => boolean,
  emit: (item: Violation) => void,
): number => {
  let count = 0;
  for (const item of parseReports(input)) {
    if (!admit()) break;
    emit(item);
    count++;
  }
  return count;
};
