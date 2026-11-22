// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The header policy of Flight responses (doc-3 section 4.3) and the
 * responses dispatch answers with before or instead of a handler.
 *
 * @module
 */

import type * as errors from "./errors.ts";

/** What a Flight response serves; it decides Cache-Control. */
export type FlightResponseKind =
  | "action"
  | "navigation"
  | "prerendered"
  | "query"
  | "island";

const CACHE_CONTROL: Readonly<Record<FlightResponseKind, string>> = {
  action: "private, no-store",
  navigation: "private, no-cache",
  prerendered: "public, max-age=0, must-revalidate",
  // Queries and islands send their declared scope; private until set.
  query: "private, no-store",
  island: "private, no-store",
};

/** The CSP every Flight response sends: it is data, never a document. */
export const FLIGHT_CSP = "default-src 'none'; frame-ancestors 'none'; sandbox";

/**
 * The headers of a Flight response. `cacheControl` overrides the kind's
 * default, for a query or island with a declared scope. No response ever
 * carries `Vary: *`.
 */
export const flightHeaders = (
  kind: FlightResponseKind,
  build: string,
  cacheControl?: string,
): Headers =>
  new Headers({
    "content-type": "text/x-component",
    "x-content-type-options": "nosniff",
    "x-robots-tag": "noindex",
    "content-security-policy": FLIGHT_CSP,
    "x-laroux-build": build,
    "cache-control": cacheControl ?? CACHE_CONTROL[kind],
  });

/** The answer to a rejected request: its status, code and headers. */
export const rejectResponse = (
  error: errors.RejectError,
  build: string,
): Response => {
  const headers = new Headers({
    "content-type": "text/plain; charset=utf-8",
    "x-content-type-options": "nosniff",
    "cache-control": "no-store",
    "x-laroux-build": build,
  });

  for (const [name, value] of Object.entries(error.headers)) {
    headers.set(name, value);
  }

  return new Response(error.code, { status: error.status, headers });
};

const escapeHtml = (text: string): string =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

/**
 * The 409 page a no-JS post of another build gets (section 4.4): a script
 * cannot reload it, so it links to a fresh copy of the page. The form data
 * is lost.
 */
export const staleFormResponse = (
  pagePath: string,
  header: Readonly<Record<string, string>>,
  build: string,
): Response => {
  const href = escapeHtml(pagePath.startsWith("/") ? pagePath : "/");
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    "x-content-type-options": "nosniff",
    "cache-control": "no-store",
    "x-laroux-build": build,
  });

  for (const [name, value] of Object.entries(header)) {
    headers.set(name, value);
  }

  return new Response(
    `<!doctype html><meta charset="utf-8"><title>This page was updated</title><p>This page was updated since it was loaded. <a href="${href}">Open the new version</a> and send the form again.</p>`,
    { status: 409, headers },
  );
};

/**
 * A Response an action returned (section 7.8): `nosniff` is always added,
 * and Set-Cookie headers are stripped, since cookies go through cookies().
 */
export const rawActionResponse = (
  response: Response,
  build: string,
): Response => {
  const headers = new Headers(response.headers);

  headers.delete("set-cookie");
  headers.set("x-content-type-options", "nosniff");
  headers.set("x-laroux-action", "raw");
  headers.set("x-laroux-build", build);

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

/**
 * Whether a no-JS post may answer with this Response without
 * `allowDocumentResponse`: a redirect, an attachment or a non-HTML type.
 */
export const isSafeFormResponse = (response: Response): boolean => {
  if (response.status >= 300 && response.status < 400) {
    return true;
  }

  const disposition = response.headers.get("content-disposition") ?? "";

  if (disposition.toLowerCase().startsWith("attachment")) {
    return true;
  }

  const type = (response.headers.get("content-type") ?? "").toLowerCase();

  return (
    type !== "" &&
    !type.startsWith("text/html") &&
    !type.startsWith("application/xhtml")
  );
};
