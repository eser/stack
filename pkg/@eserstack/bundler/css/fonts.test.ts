// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as fonts from "./fonts.ts";
import type { FontFile } from "./types.ts";

// ============================================================================
// extractFontUrls tests
// ============================================================================

/**
 * A view of `css` that counts the characters a scan reads: one per index
 * read, the characters indexOf passes over, and the length startsWith or
 * slice covers. Any other way of reading the text throws, so a scan that
 * hands the whole string to something else (a regular expression, for one)
 * fails here instead of going uncounted.
 */
const countedScan = (
  css: string,
): { readonly view: string; readonly reads: () => number } => {
  let reads = 0;
  const methods: Record<string, (...args: never[]) => unknown> = {
    indexOf: (search: string, from = 0) => {
      const found = css.indexOf(search, from);
      reads += (found === -1 ? css.length : found + search.length) - from;
      return found;
    },
    startsWith: (search: string, position = 0) => {
      reads += search.length;
      return css.startsWith(search, position);
    },
    slice: (start = 0, end = css.length) => {
      reads += Math.max(0, end - start);
      return css.slice(start, end);
    },
  };

  const view = new Proxy(new String(css), {
    get: (_target, property) => {
      if (property === "length") {
        return css.length;
      }
      if (typeof property === "string" && /^\d+$/.test(property)) {
        reads += 1;
        return css[Number(property)];
      }
      const method =
        typeof property === "string" ? methods[property] : undefined;
      if (method !== undefined) {
        return method;
      }
      throw new Error(
        `the scan read the CSS through ${String(property)}, which this test does not count`,
      );
    },
  });

  // The proxy stands in for the string; it answers every read the scan makes.
  return { view: view as unknown as string, reads: () => reads };
};

nodeTest.test("extractFontUrls extracts woff2 URLs from CSS", () => {
  const css = `
    @font-face {
      src: url(https://fonts.gstatic.com/s/roboto/v30/KFOmCnqEu92Fr1Mu4mxK.woff2) format('woff2');
    }
  `;

  const urls = fonts.extractFontUrls(css);

  assert.assertEquals(urls.length, 1);
  assert.assert(urls[0]?.includes(".woff2"));
});

nodeTest.test("extractFontUrls extracts woff URLs", () => {
  const css = `
    @font-face {
      src: url(https://fonts.example.com/font.woff) format('woff');
    }
  `;

  const urls = fonts.extractFontUrls(css);

  assert.assertEquals(urls.length, 1);
  assert.assert(urls[0]?.includes(".woff"));
});

nodeTest.test("extractFontUrls extracts ttf URLs", () => {
  const css = `
    @font-face {
      src: url(https://fonts.example.com/font.ttf) format('truetype');
    }
  `;

  const urls = fonts.extractFontUrls(css);

  assert.assertEquals(urls.length, 1);
  assert.assert(urls[0]?.includes(".ttf"));
});

nodeTest.test("extractFontUrls handles double-quoted URLs", () => {
  const css = `
    @font-face {
      src: url("https://fonts.example.com/font.woff2");
    }
  `;

  const urls = fonts.extractFontUrls(css);

  assert.assertEquals(urls.length, 1);
  assert.assertEquals(urls[0], "https://fonts.example.com/font.woff2");
});

nodeTest.test("extractFontUrls handles single-quoted URLs", () => {
  const css = `
    @font-face {
      src: url('https://fonts.example.com/font.woff2');
    }
  `;

  const urls = fonts.extractFontUrls(css);

  assert.assertEquals(urls.length, 1);
  assert.assertEquals(urls[0], "https://fonts.example.com/font.woff2");
});

nodeTest.test("extractFontUrls handles unquoted URLs", () => {
  const css = `
    @font-face {
      src: url(https://fonts.example.com/font.woff2);
    }
  `;

  const urls = fonts.extractFontUrls(css);

  assert.assertEquals(urls.length, 1);
});

nodeTest.test("extractFontUrls returns empty array when no font URLs", () => {
  const css = `.foo { color: red; background: url(image.png); }`;

  const urls = fonts.extractFontUrls(css);

  assert.assertEquals(urls.length, 0);
});

nodeTest.test("extractFontUrls extracts multiple URLs", () => {
  const css = `
    @font-face {
      src: url(https://fonts.example.com/roboto-regular.woff2);
    }
    @font-face {
      src: url(https://fonts.example.com/roboto-bold.woff2);
    }
  `;

  const urls = fonts.extractFontUrls(css);

  assert.assertEquals(urls.length, 2);
});

nodeTest.test(
  "extractFontUrls handles quoted, unquoted and malformed values",
  () => {
    const cases: readonly [css: string, urls: string[]][] = [
      ["url(https://x/f.woff2)", ["https://x/f.woff2"]],
      [`url("https://x/f.woff2")`, ["https://x/f.woff2"]],
      ["url('https://x/f.woff2')", ["https://x/f.woff2"]],
      // Mismatched quotes are not a url() value, so nothing is extracted.
      [`url("https://x/f.woff2')`, []],
      [`url('https://x/f.woff2")`, []],
      ["url(https://x/f.woff2", []],
      ["url()", []],
      ["url(image.png)", []],
      ["url(a.woff2)url(b.ttf)", ["a.woff2", "b.ttf"]],
      // The value may itself contain "(" — only quotes and ")" end it.
      ["url(url(a.woff2)", ["url(a.woff2"]],
      // A quote ends the outer value, so the inner url() is what matches.
      ["url(x'url(a.woff2)", ["a.woff2"]],
      // Unquoted values keep their padding, as CSS url() tokens do not trim.
      [
        "src: url( https://x/f.woff2 ) format('woff2');",
        [" https://x/f.woff2 "],
      ],
    ];

    for (const [css, urls] of cases) {
      assert.assertEquals(fonts.extractFontUrls(css), urls, css);
    }
  },
);

nodeTest.test(
  "extractFontUrls stays linear on adversarial CSS (ReDoS regression)",
  () => {
    // The old /url\((["']?)([^"')]+)\1\)/g re-read the value from every "url("
    // offset before failing, so this shape cost quadratic time: 16k repeats
    // already took ~1.5s and a fetched stylesheet is attacker-influenced input.
    const css = "url(".repeat(20_000) + "a".repeat(20_000) + ".woff2";
    const scan = countedScan(css);

    assert.assertEquals(fonts.extractFontUrls(scan.view), []);

    // The linear scan reads each character about three times; the quadratic
    // one read the input thousands of times over.
    assert.assertLess(
      scan.reads(),
      8 * css.length,
      `extractFontUrls read ${scan.reads()} characters of ${css.length}`,
    );
  },
);

// ============================================================================
// extractFontFamilies tests
// ============================================================================

nodeTest.test(
  "extractFontFamilies extracts single font family from URL",
  () => {
    const url =
      "https://fonts.googleapis.com/css2?family=Roboto:wght@400;500&display=swap";

    const families = fonts.extractFontFamilies(url);

    assert.assertEquals(families.length, 1);
    assert.assertEquals(families[0], "Roboto");
  },
);

nodeTest.test("extractFontFamilies extracts multiple font families", () => {
  const url =
    "https://fonts.googleapis.com/css2?family=Roboto|Open+Sans&display=swap";

  const families = fonts.extractFontFamilies(url);

  assert.assertEquals(families.length, 2);
  assert.assertEquals(families[0], "Roboto");
  assert.assertEquals(families[1], "Open Sans");
});

nodeTest.test("extractFontFamilies decodes URL-encoded family names", () => {
  const url =
    "https://fonts.googleapis.com/css2?family=Roboto+Mono&display=swap";

  const families = fonts.extractFontFamilies(url);

  assert.assertEquals(families.length, 1);
  assert.assertEquals(families[0], "Roboto Mono");
});

nodeTest.test(
  "extractFontFamilies extracts family name without weight specifier",
  () => {
    const url =
      "https://fonts.googleapis.com/css2?family=Inter:wght@100;200;300;400;500&display=swap";

    const families = fonts.extractFontFamilies(url);

    assert.assertEquals(families.length, 1);
    assert.assertEquals(families[0], "Inter");
  },
);

nodeTest.test("extractFontFamilies returns empty array for invalid URL", () => {
  const url = "https://fonts.googleapis.com/css2?display=swap";

  const families = fonts.extractFontFamilies(url);

  assert.assertEquals(families.length, 0);
});

// ============================================================================
// rewriteFontFaceCss tests
// ============================================================================

nodeTest.test("rewriteFontFaceCss replaces CDN URLs with local paths", () => {
  const originalCss = `
    @font-face {
      src: url(https://fonts.gstatic.com/s/roboto/font.woff2);
    }
  `;
  const fontFiles: FontFile[] = [
    {
      url: "https://fonts.gstatic.com/s/roboto/font.woff2",
      localPath: "/dist/fonts/font.woff2",
      filename: "font.woff2",
      format: "woff2",
    },
  ];

  const rewritten = fonts.rewriteFontFaceCss(originalCss, fontFiles, "/fonts");

  assert.assert(rewritten.includes("/fonts/font.woff2"));
  // Check that no external URLs remain by verifying no http(s):// protocol prefixes
  // Using regex for proper URL detection instead of simple substring check
  assert.assertEquals(
    /https?:\/\//.test(rewritten),
    false,
    "External URLs should be rewritten to local paths",
  );
});

nodeTest.test("rewriteFontFaceCss handles multiple font files", () => {
  const originalCss = `
    @font-face { src: url(https://cdn.example.com/a.woff2); }
    @font-face { src: url(https://cdn.example.com/b.woff2); }
  `;
  const fontFiles: FontFile[] = [
    {
      url: "https://cdn.example.com/a.woff2",
      localPath: "/dist/fonts/a.woff2",
      filename: "a.woff2",
      format: "woff2",
    },
    {
      url: "https://cdn.example.com/b.woff2",
      localPath: "/dist/fonts/b.woff2",
      filename: "b.woff2",
      format: "woff2",
    },
  ];

  const rewritten = fonts.rewriteFontFaceCss(originalCss, fontFiles, "/fonts");

  assert.assert(rewritten.includes("/fonts/a.woff2"));
  assert.assert(rewritten.includes("/fonts/b.woff2"));
});

nodeTest.test("rewriteFontFaceCss preserves other CSS content", () => {
  const originalCss = `
    /* Google Fonts */
    @font-face {
      font-family: 'Roboto';
      src: url(https://cdn.example.com/roboto.woff2);
      font-display: swap;
    }
  `;
  const fontFiles: FontFile[] = [
    {
      url: "https://cdn.example.com/roboto.woff2",
      localPath: "/dist/fonts/roboto.woff2",
      filename: "roboto.woff2",
      format: "woff2",
    },
  ];

  const rewritten = fonts.rewriteFontFaceCss(originalCss, fontFiles, "/fonts");

  assert.assert(rewritten.includes("font-family"));
  assert.assert(rewritten.includes("font-display: swap"));
  assert.assert(rewritten.includes("Google Fonts"));
});

// ============================================================================
// generatePreloadHints tests
// ============================================================================

nodeTest.test("generatePreloadHints generates HTML preload link tags", () => {
  const fontFiles: FontFile[] = [
    {
      url: "https://cdn.example.com/font.woff2",
      localPath: "/dist/fonts/font.woff2",
      filename: "font.woff2",
      format: "woff2",
    },
  ];

  const hints = fonts.generatePreloadHints(fontFiles, "/fonts");

  assert.assertEquals(hints.length, 1);
  assert.assert(hints[0]?.includes('<link rel="preload"'));
  assert.assert(hints[0]?.includes('href="/fonts/font.woff2"'));
});

nodeTest.test(
  "generatePreloadHints includes correct crossorigin attribute",
  () => {
    const fontFiles: FontFile[] = [
      {
        url: "https://cdn.example.com/font.woff2",
        localPath: "/dist/fonts/font.woff2",
        filename: "font.woff2",
        format: "woff2",
      },
    ];

    const hints = fonts.generatePreloadHints(fontFiles, "/fonts");

    assert.assert(hints[0]?.includes('crossorigin="anonymous"'));
  },
);

nodeTest.test(
  "generatePreloadHints uses correct font format in type attribute",
  () => {
    const fontFiles: FontFile[] = [
      {
        url: "https://cdn.example.com/font.woff2",
        localPath: "/dist/fonts/font.woff2",
        filename: "font.woff2",
        format: "woff2",
      },
    ];

    const hints = fonts.generatePreloadHints(fontFiles, "/fonts");

    assert.assert(hints[0]?.includes('type="font/woff2"'));
  },
);

nodeTest.test("generatePreloadHints uses publicPath in href", () => {
  const fontFiles: FontFile[] = [
    {
      url: "https://cdn.example.com/font.woff2",
      localPath: "/dist/fonts/font.woff2",
      filename: "font.woff2",
      format: "woff2",
    },
  ];

  const hints = fonts.generatePreloadHints(fontFiles, "/custom/path");

  assert.assert(hints[0]?.includes('href="/custom/path/font.woff2"'));
});

nodeTest.test("generatePreloadHints handles multiple fonts", () => {
  const fontFiles: FontFile[] = [
    {
      url: "url1",
      localPath: "path1",
      filename: "font1.woff2",
      format: "woff2",
    },
    {
      url: "url2",
      localPath: "path2",
      filename: "font2.woff",
      format: "woff",
    },
  ];

  const hints = fonts.generatePreloadHints(fontFiles, "/fonts");

  assert.assertEquals(hints.length, 2);
  assert.assert(hints[0]?.includes("font1.woff2"));
  assert.assert(hints[1]?.includes("font2.woff"));
});

// ============================================================================
// generateInlineFontFaceCss tests
// ============================================================================

nodeTest.test(
  "generateInlineFontFaceCss generates valid @font-face declarations",
  () => {
    const fontFiles: FontFile[] = [
      {
        url: "https://cdn.example.com/roboto.woff2",
        localPath: "/dist/fonts/roboto.woff2",
        filename: "roboto.woff2",
        format: "woff2",
      },
    ];

    const css = fonts.generateInlineFontFaceCss(fontFiles, "/fonts", [
      "Roboto",
    ]);

    assert.assert(css.includes("@font-face"));
    assert.assert(css.includes("font-family: 'Roboto'"));
    assert.assert(css.includes("src: url('/fonts/roboto.woff2')"));
  },
);

nodeTest.test("generateInlineFontFaceCss includes font-display swap", () => {
  const fontFiles: FontFile[] = [
    {
      url: "url",
      localPath: "path",
      filename: "font.woff2",
      format: "woff2",
    },
  ];

  const css = fonts.generateInlineFontFaceCss(fontFiles, "/fonts", ["Inter"]);

  assert.assert(css.includes("font-display: swap"));
});

nodeTest.test("generateInlineFontFaceCss uses first family name", () => {
  const fontFiles: FontFile[] = [
    {
      url: "url",
      localPath: "path",
      filename: "font.woff2",
      format: "woff2",
    },
  ];

  const css = fonts.generateInlineFontFaceCss(fontFiles, "/fonts", [
    "Roboto",
    "Open Sans",
  ]);

  assert.assert(css.includes("font-family: 'Roboto'"));
});

nodeTest.test("generateInlineFontFaceCss handles multiple fonts", () => {
  const fontFiles: FontFile[] = [
    { url: "u1", localPath: "p1", filename: "a.woff2", format: "woff2" },
    { url: "u2", localPath: "p2", filename: "b.woff2", format: "woff2" },
  ];

  const css = fonts.generateInlineFontFaceCss(fontFiles, "/fonts", ["Font"]);

  const fontFaceCount = (css.match(/@font-face/g) ?? []).length;
  assert.assertEquals(fontFaceCount, 2);
});

// ============================================================================
// Real-world pattern tests (from laroux codebase analysis)
// ============================================================================

nodeTest.test(
  "extractFontUrls handles multiple weights in separate font-face blocks",
  () => {
    const css = `
    @font-face {
      font-family: 'Open Sans';
      src: url(https://fonts.gstatic.com/s/opensans/font-400.woff2) format('woff2');
      font-weight: 400;
    }
    @font-face {
      font-family: 'Open Sans';
      src: url(https://fonts.gstatic.com/s/opensans/font-500.woff2) format('woff2');
      font-weight: 500;
    }
    @font-face {
      font-family: 'Open Sans';
      src: url(https://fonts.gstatic.com/s/opensans/font-700.woff2) format('woff2');
      font-weight: 700;
    }
  `;

    const urls = fonts.extractFontUrls(css);

    assert.assertEquals(urls.length, 3);
    assert.assert(urls[0]?.includes("font-400"));
    assert.assert(urls[1]?.includes("font-500"));
    assert.assert(urls[2]?.includes("font-700"));
  },
);

nodeTest.test(
  "rewriteFontFaceCss preserves font-family declaration in font-face",
  () => {
    const originalCss = `
    @font-face {
      font-family: 'Open Sans';
      src: url(https://cdn.example.com/opensans.woff2) format('woff2');
      font-weight: 400;
      font-style: normal;
    }
  `;
    const fontFiles: FontFile[] = [
      {
        url: "https://cdn.example.com/opensans.woff2",
        localPath: "/dist/fonts/opensans.woff2",
        filename: "opensans.woff2",
        format: "woff2",
      },
    ];

    const rewritten = fonts.rewriteFontFaceCss(
      originalCss,
      fontFiles,
      "/fonts",
    );

    assert.assert(rewritten.includes("font-family: 'Open Sans'"));
    assert.assert(rewritten.includes("font-weight: 400"));
    assert.assert(rewritten.includes("font-style: normal"));
  },
);

nodeTest.test(
  "extractFontFamilies handles multiple font families with weights using pipe syntax",
  () => {
    // Google Fonts API v2 uses pipe (|) to separate multiple families in a single family= param
    const url =
      "https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;500;600;700|Roboto+Mono:wght@400;500&display=swap";

    const families = fonts.extractFontFamilies(url);

    assert.assertEquals(families.length, 2);
    assert.assertEquals(families[0], "Open Sans");
    assert.assertEquals(families[1], "Roboto Mono");
  },
);
