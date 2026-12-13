// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import type * as rsc from "../rsc/mod.ts";
import * as guard from "./mod.ts";

const APP = "https://app.test";

type Row = {
  readonly name: string;
  readonly method?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly policy?: guard.GuardPolicy;
  readonly options?: guard.GuardOptions;
  /** A status, or "pass". */
  readonly expect: "pass" | 400 | 403 | 404 | 415;
  readonly reason?: guard.GuardReason;
};

const requestOf = (row: Row, base: Record<string, string>): Request =>
  new Request(`${APP}/page/_.rsc`, {
    method: row.method ?? "POST",
    headers: { ...base, ...row.headers },
  });

const check = (
  kind: guard.GuardKind,
  base: Record<string, string>,
  row: Row,
): void => {
  const decision = guard.guardActionRequest(
    requestOf(row, base),
    row.policy ?? {},
    kind,
    row.options,
  );

  if (row.expect === "pass") {
    assert.assertEquals(decision, { ok: true }, `${kind}: ${row.name}`);

    return;
  }

  assert.assert(!decision.ok, `${kind}: ${row.name} passed`);
  assert.assertEquals(decision.status, row.expect, `${kind}: ${row.name}`);

  if (row.reason !== undefined) {
    assert.assertEquals(decision.reason, row.reason, `${kind}: ${row.name}`);
  }
};

const SAME_ORIGIN_FETCH = {
  "sec-fetch-site": "same-origin",
  "sec-fetch-mode": "cors",
  "sec-fetch-dest": "empty",
  origin: APP,
} as const;

// The content a valid unsafe request of each kind sends.
const UNSAFE_BASE: Readonly<
  Record<"rsc" | "json" | "query" | "island", Record<string, string>>
> = {
  rsc: { "x-rsc-action": "a1", "content-type": "text/plain;charset=UTF-8" },
  json: { "content-type": "application/json" },
  query: { "content-type": "text/plain;charset=UTF-8" },
  island: { "content-type": "text/plain;charset=UTF-8" },
};

// doc-3 section 5, first row: the Fetch Metadata and Origin rules of every
// unsafe kind.
const UNSAFE_ORIGIN_ROWS: readonly Row[] = [
  {
    name: "a same-origin fetch, as callServer sends it",
    headers: SAME_ORIGIN_FETCH,
    expect: "pass",
  },
  {
    name: "Sec-Fetch-Site none",
    headers: { "sec-fetch-site": "none", "sec-fetch-mode": "cors" },
    expect: "pass",
  },
  {
    name: "a navigate-mode request",
    headers: { ...SAME_ORIGIN_FETCH, "sec-fetch-mode": "navigate" },
    expect: 403,
    reason: "navigate-mode",
  },
  {
    name: "Sec-Fetch-Site same-site",
    headers: { ...SAME_ORIGIN_FETCH, "sec-fetch-site": "same-site" },
    expect: 403,
    reason: "same-site",
  },
  {
    name: "Sec-Fetch-Site same-site with the opt-in",
    headers: { ...SAME_ORIGIN_FETCH, "sec-fetch-site": "same-site" },
    policy: { allowSameSite: true },
    expect: "pass",
  },
  {
    name: "a cross-site no-cors post",
    headers: {
      "sec-fetch-site": "cross-site",
      "sec-fetch-mode": "no-cors",
      origin: "https://evil.test",
    },
    expect: 403,
    reason: "cross-site",
  },
  {
    name: "an unknown Sec-Fetch-Site value",
    headers: { "sec-fetch-site": "other", origin: APP },
    expect: 403,
    reason: "cross-site",
  },
  {
    name: "Origin null, even beside same-origin",
    headers: { ...SAME_ORIGIN_FETCH, origin: "null" },
    expect: 403,
    reason: "null-origin",
  },
  {
    name: "Origin null without Fetch Metadata",
    headers: { origin: "null" },
    expect: 403,
    reason: "null-origin",
  },
  {
    name: "the request's own Origin without Fetch Metadata",
    headers: { origin: APP },
    expect: "pass",
  },
  {
    name: "the canonical Origin without Fetch Metadata",
    headers: { origin: "https://example.com" },
    policy: { canonicalOrigin: "https://example.com" },
    expect: "pass",
  },
  {
    name: "the request's host when a canonical origin is set",
    headers: { origin: APP },
    policy: { canonicalOrigin: "https://example.com" },
    expect: 403,
    reason: "origin-mismatch",
  },
  {
    name: "an allowedOrigins entry",
    headers: { origin: "https://proxy.test:8443" },
    policy: { allowedOrigins: ["https://proxy.test:8443"] },
    expect: "pass",
  },
  {
    name: "another port",
    headers: { origin: "https://app.test:8443" },
    expect: 403,
    reason: "origin-mismatch",
  },
  {
    name: "another scheme",
    headers: { origin: "http://app.test" },
    expect: 403,
    reason: "origin-mismatch",
  },
  {
    name: "a subdomain",
    headers: { origin: "https://sub.app.test" },
    expect: 403,
    reason: "origin-mismatch",
  },
  {
    name: "an Origin with a path",
    headers: { origin: `${APP}/x` },
    expect: 403,
    reason: "malformed-origin",
  },
  {
    name: "an Origin that is no URL",
    headers: { origin: "app.test" },
    expect: 403,
    reason: "malformed-origin",
  },
  {
    name: "forwarded host and proto without trustProxy",
    headers: {
      origin: "https://public.test",
      "x-forwarded-host": "public.test",
      "x-forwarded-proto": "https",
    },
    expect: 403,
    reason: "origin-mismatch",
  },
  {
    name: "forwarded host and proto with trustProxy",
    headers: {
      origin: "https://public.test",
      "x-forwarded-host": "public.test, inner.test",
      "x-forwarded-proto": "https",
    },
    policy: { trustProxy: true },
    expect: "pass",
  },
  {
    name: "a forwarded host that is no host, with trustProxy",
    headers: {
      origin: "https://public.test",
      "x-forwarded-host": "public.test/evil",
    },
    policy: { trustProxy: true },
    expect: 403,
    reason: "origin-mismatch",
  },
  {
    name: "neither Origin nor Fetch Metadata",
    expect: 403,
    reason: "headerless",
  },
  {
    name: "neither header, for an action with headerless allow",
    options: { headerless: "allow" },
    expect: "pass",
  },
  {
    name: "a cross-site request, for an action with headerless allow",
    headers: { "sec-fetch-site": "cross-site", origin: "https://evil.test" },
    options: { headerless: "allow" },
    expect: 403,
    reason: "cross-site",
  },
];

// The content rules of the first row: `rsc` needs `x-rsc-action` and a
// text/plain or multipart body, `json` needs application/json, and
// urlencoded gets 415.
const CONTENT_ROWS: Readonly<
  Record<"rsc" | "json" | "query" | "island", readonly Row[]>
> = {
  rsc: [
    {
      name: "no x-rsc-action",
      headers: { ...SAME_ORIGIN_FETCH, "x-rsc-action": "" },
      expect: 400,
      reason: "missing-action-header",
    },
    {
      name: "a multipart body",
      headers: {
        ...SAME_ORIGIN_FETCH,
        "content-type": "multipart/form-data; boundary=x",
      },
      expect: "pass",
    },
    {
      name: "a urlencoded body",
      headers: {
        ...SAME_ORIGIN_FETCH,
        "content-type": "application/x-www-form-urlencoded",
      },
      expect: 415,
      reason: "content-type",
    },
    {
      name: "a JSON body",
      headers: { ...SAME_ORIGIN_FETCH, "content-type": "application/json" },
      expect: 415,
    },
  ],
  json: [
    {
      name: "application/json with a charset",
      headers: {
        ...SAME_ORIGIN_FETCH,
        "content-type": "Application/JSON; charset=utf-8",
      },
      expect: "pass",
    },
    {
      name: "a text/plain body",
      headers: { ...SAME_ORIGIN_FETCH, "content-type": "text/plain" },
      expect: 415,
    },
    {
      name: "a urlencoded body",
      headers: {
        ...SAME_ORIGIN_FETCH,
        "content-type": "application/x-www-form-urlencoded",
      },
      expect: 415,
    },
  ],
  query: [
    {
      name: "a urlencoded body",
      headers: {
        ...SAME_ORIGIN_FETCH,
        "content-type": "application/x-www-form-urlencoded",
      },
      expect: 415,
    },
    {
      name: "a multipart reply",
      headers: {
        ...SAME_ORIGIN_FETCH,
        "content-type": "multipart/form-data; boundary=x",
      },
      expect: "pass",
    },
  ],
  island: [
    {
      name: "a urlencoded body",
      headers: {
        ...SAME_ORIGIN_FETCH,
        "content-type": "application/x-www-form-urlencoded",
      },
      expect: 415,
    },
    {
      name: "a JSON body",
      headers: { ...SAME_ORIGIN_FETCH, "content-type": "application/json" },
      expect: "pass",
    },
  ],
};

// doc-3 section 5, last row: the GET forms of `query` and `island`.
const SAFE_ROWS: readonly Row[] = [
  {
    name: "a headerless GET, as a CDN revalidates",
    method: "GET",
    expect: "pass",
  },
  {
    name: "a same-origin fetch",
    method: "GET",
    headers: SAME_ORIGIN_FETCH,
    expect: "pass",
  },
  {
    name: "a cross-site no-cors GET",
    method: "GET",
    headers: {
      "sec-fetch-site": "cross-site",
      "sec-fetch-mode": "no-cors",
      "sec-fetch-dest": "image",
    },
    expect: "pass",
  },
  {
    name: "a navigation",
    method: "GET",
    headers: { ...SAME_ORIGIN_FETCH, "sec-fetch-mode": "navigate" },
    expect: 404,
    reason: "navigate-mode",
  },
  {
    name: "a document request",
    method: "GET",
    headers: { ...SAME_ORIGIN_FETCH, "sec-fetch-dest": "document" },
    expect: 404,
    reason: "document-request",
  },
  {
    name: "a HEAD navigation",
    method: "HEAD",
    headers: { "sec-fetch-mode": "navigate" },
    expect: 404,
  },
];

const MULTIPART = { "content-type": "multipart/form-data; boundary=x" };

// The navigation a form post is in Chromium 159 (WebKit 27.2 sends the same
// without Sec-Fetch-User).
const FORM_NAVIGATION = {
  "sec-fetch-site": "same-origin",
  "sec-fetch-mode": "navigate",
  "sec-fetch-dest": "document",
  origin: APP,
} as const;

// doc-3 section 5, the `form-page` row. Provisional until Firefox is
// recorded (TASK-283).
const FORM_PAGE_ROWS: readonly Row[] = [
  {
    name: "a post with JS off or before hydration (Chromium)",
    headers: { ...FORM_NAVIGATION, "sec-fetch-user": "?1" },
    expect: "pass",
  },
  {
    name: "the same post without Sec-Fetch-User (WebKit)",
    headers: FORM_NAVIGATION,
    expect: "pass",
  },
  {
    name: "a post from a same-origin iframe",
    headers: { ...FORM_NAVIGATION, "sec-fetch-dest": "iframe" },
    expect: "pass",
  },
  {
    name: "a post from a same-origin frame",
    headers: { ...FORM_NAVIGATION, "sec-fetch-dest": "frame" },
    expect: "pass",
  },
  {
    name: "a post from another site",
    headers: {
      ...FORM_NAVIGATION,
      "sec-fetch-site": "cross-site",
      origin: "https://evil.test",
    },
    expect: 403,
    reason: "cross-site",
  },
  {
    name: "a post from a sibling subdomain",
    headers: { ...FORM_NAVIGATION, "sec-fetch-site": "same-site" },
    expect: 403,
    reason: "same-site",
  },
  {
    name: "a same-origin fetch, not a navigation",
    headers: { ...FORM_NAVIGATION, "sec-fetch-mode": "cors" },
    expect: 403,
    reason: "fetch-mode",
  },
  {
    name: "a navigation into something other than a document or frame",
    headers: { ...FORM_NAVIGATION, "sec-fetch-dest": "empty" },
    expect: 403,
    reason: "fetch-dest",
  },
  {
    name: "a urlencoded post",
    headers: {
      ...FORM_NAVIGATION,
      "content-type": "application/x-www-form-urlencoded",
    },
    expect: 415,
    reason: "content-type",
  },
  {
    name: "the canonical Origin without Fetch Metadata",
    headers: { origin: "https://example.com" },
    policy: { canonicalOrigin: "https://example.com" },
    expect: "pass",
  },
  {
    name: "the request's own Origin without Fetch Metadata",
    headers: { origin: APP },
    expect: "pass",
  },
  {
    name: "another Origin without Fetch Metadata",
    headers: { origin: "https://evil.test" },
    expect: 403,
    reason: "origin-mismatch",
  },
  {
    name: "an allowedOrigins entry without Fetch Metadata",
    headers: { origin: "https://proxy.test" },
    policy: { allowedOrigins: ["https://proxy.test"] },
    expect: 403,
    reason: "origin-mismatch",
  },
  {
    name: "Origin null without Fetch Metadata",
    headers: { origin: "null" },
    expect: 403,
    reason: "null-origin",
  },
  {
    name: "neither Origin nor Fetch Metadata",
    expect: 403,
    reason: "headerless",
  },
];

nodeTest.describe("guardActionRequest", () => {
  for (const kind of ["rsc", "json", "query", "island"] as const) {
    nodeTest.it(`applies the unsafe row to ${kind} POSTs`, () => {
      for (const row of UNSAFE_ORIGIN_ROWS) {
        check(kind, UNSAFE_BASE[kind], row);
      }

      for (const row of CONTENT_ROWS[kind]) {
        check(kind, UNSAFE_BASE[kind], row);
      }
    });
  }

  for (const kind of ["query", "island"] as const) {
    nodeTest.it(`applies the GET row to ${kind} GETs`, () => {
      for (const row of SAFE_ROWS) {
        check(kind, {}, row);
      }
    });
  }

  nodeTest.it("applies the form-page row to no-JS posts", () => {
    for (const row of FORM_PAGE_ROWS) {
      check("form-page", MULTIPART, row);
    }
  });

  // AC #2.
  nodeTest.it("refuses a navigation to _.rsc", () => {
    const decision = guard.guardActionRequest(
      new Request(`${APP}/page/_.rsc`, {
        method: "POST",
        headers: { ...UNSAFE_BASE.rsc, ...FORM_NAVIGATION },
      }),
      {},
      "rsc",
    );

    assert.assertEquals(decision, {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      reason: "navigate-mode",
    });
  });

  nodeTest.it("lets a document form post from a same-origin iframe in", () => {
    const decision = guard.guardActionRequest(
      new Request(`${APP}/page`, {
        method: "POST",
        headers: {
          ...MULTIPART,
          ...FORM_NAVIGATION,
          "sec-fetch-dest": "iframe",
        },
      }),
      {},
      "form-page",
    );

    assert.assertEquals(decision, { ok: true });
  });

  nodeTest.it("throws for a policy origin with a path", () => {
    assert.assertThrows(
      () =>
        guard.guardActionRequest(
          new Request(APP, { method: "POST" }),
          { canonicalOrigin: "https://example.com/app" },
          "rsc",
        ),
      TypeError,
      "canonicalOrigin",
    );
    assert.assertThrows(
      () =>
        guard.createActionGuard(
          { allowedOrigins: ["proxy.test"] },
          { build: "b~" },
        ),
      TypeError,
      "allowedOrigins",
    );
  });
});

nodeTest.describe("createActionGuard", () => {
  const headerless = new Request(`${APP}/page/_.rsc`, {
    method: "POST",
    headers: UNSAFE_BASE.rsc,
  });

  nodeTest.it("plugs into dispatch's guard option", () => {
    const actionGuard: rsc.ActionGuard = guard.createActionGuard(
      {},
      { build: "b1~f1" },
    );

    assert.assertEquals(
      actionGuard(
        new Request(`${APP}/page/_.rsc`, {
          method: "POST",
          headers: { ...UNSAFE_BASE.rsc, ...SAME_ORIGIN_FETCH },
        }),
        "rsc",
        { headerless: "reject", actionId: "a1" },
      ),
      null,
    );
  });

  // AC #3, at the guard; rsc/dispatch.test.ts sends the same request
  // through dispatch.
  nodeTest.it(
    "refuses a headerless post with 403 FORBIDDEN and logs it in dev",
    async () => {
      const lines: string[] = [];
      const actionGuard = guard.createActionGuard(
        {},
        { build: "b1~f1", dev: { log: (line) => lines.push(line) } },
      );
      const response = actionGuard(headerless, "rsc", {
        headerless: "reject",
        actionId: "a1",
      });

      assert.assert(response !== null);
      assert.assertEquals(response.status, 403);
      assert.assertEquals(await response.text(), "FORBIDDEN");
      assert.assertEquals(response.headers.get("x-laroux-build"), "b1~f1");
      assert.assertEquals(response.headers.get("cache-control"), "no-store");
      assert.assertEquals(lines, [
        'laroux: 403 FORBIDDEN for action a1 (rsc): the request has neither an Origin nor a Sec-Fetch-Site header. Send an Origin header that matches the app\'s origin, or set headerless: "allow" on the action to accept such requests.',
      ]);

      assert.assertEquals(
        actionGuard(headerless, "rsc", { headerless: "allow", actionId: "a1" }),
        null,
      );
      assert.assertEquals(lines.length, 1);
    },
  );

  nodeTest.it("logs nothing outside dev or for other refusals", () => {
    const lines: string[] = [];
    const quiet = guard.createActionGuard({}, { build: "b~" });
    const dev = guard.createActionGuard(
      {},
      { build: "b~", dev: { log: (line) => lines.push(line) } },
    );

    assert.assertEquals(
      quiet(headerless, "rsc", { actionId: "a1" })?.status,
      403,
    );
    assert.assertEquals(
      dev(
        new Request(`${APP}/page/_.rsc`, {
          method: "POST",
          headers: { ...UNSAFE_BASE.rsc, "sec-fetch-site": "cross-site" },
        }),
        "rsc",
        { actionId: "a1" },
      )?.status,
      403,
    );
    assert.assertEquals(lines, []);
  });

  nodeTest.it("names no opt-in for a headerless no-JS post", () => {
    assert.assertEquals(
      guard.headerlessLogLine("form-page", null),
      "laroux: 403 FORBIDDEN for a form-page request: the request has neither an Origin nor a Sec-Fetch-Site header. Send an Origin header that matches the app's origin.",
    );
  });
});
