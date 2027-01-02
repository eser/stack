// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Read only the most preferred available representation.
/* oxlint-disable no-await-in-loop */

/** Representation names ordered by client preference. */
export type Encoding = "br" | "gzip" | "identity";
// Highest quality first. Identity is the implicit fallback.
/** Rank acceptable representations by quality with identity as the implicit fallback. */
export const encodings = (header: string | null): readonly Encoding[] => {
  const qualities = new Map<string, number>();
  for (const token of (header ?? "").toLowerCase().split(",")) {
    const match =
      /^\s*([\w*-]+)\s*(?:;\s*q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?\s*$/.exec(
        token,
      );
    if (match?.[1] !== undefined)
      qualities.set(match[1], Number(match[2] ?? 1));
  }
  const q = (name: Encoding) =>
    qualities.get(name) ??
    (name === "identity"
      ? qualities.get("*") === 0
        ? 0
        : 0.0001
      : (qualities.get("*") ?? 0));
  const candidates: Encoding[] = ["br", "gzip", "identity"];
  return candidates.filter((name) => q(name) > 0).sort((a, b) => q(b) - q(a));
};
/** Read the preferred available bytes, handle conditional requests and return 406 if none match. */
export const assetResponse = async (
  request: Request,
  headers: HeadersInit,
  read: (encoding: Encoding) => Promise<Uint8Array | null>,
): Promise<Response> => {
  const out = new Headers(headers);
  out.delete("Content-Encoding");
  out.delete("Content-Length");
  out.append("Vary", "Accept-Encoding");
  for (const encoding of encodings(request.headers.get("accept-encoding"))) {
    const data = await read(encoding);
    if (data === null) continue;
    const hash = new Uint8Array(
      await crypto.subtle.digest("SHA-256", new Uint8Array(data)),
    );
    const tag =
      '"' +
      encoding +
      "-" +
      Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("") +
      '"';
    out.set("ETag", tag);
    if (encoding !== "identity") out.set("Content-Encoding", encoding);
    const matches = request.headers
      .get("if-none-match")
      ?.split(",")
      .some(
        (item) =>
          item.trim() === "*" || item.trim().replace(/^W\//, "") === tag,
      );
    if (
      matches === true &&
      (request.method === "GET" || request.method === "HEAD")
    )
      return new Response(null, { status: 304, headers: out });
    out.set("Content-Length", String(data.byteLength));
    return new Response(
      request.method === "HEAD" ? null : new Uint8Array(data),
      { headers: out },
    );
  }
  return new Response(null, {
    status: 406,
    headers: { Vary: "Accept-Encoding" },
  });
};
