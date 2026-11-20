// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as fs from "node:fs/promises";
import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import type {
  MuxServerFrame,
  ScreenColor,
  ScreenCursor,
  ScreenLink,
  ScreenRun,
  ScreenStyle,
  ScreenUpdate,
} from "./mux-protocol.ts";

// The screen frame the Go mux server sends for a pane that printed colours,
// a hyperlink, a wide character, a wrapped line and history lines. A Go test
// (pkg/ajan/muxfx/screen_message_fixture_internal_test.go) fails when the
// server would write it differently.
const FIXTURE = new URL(
  "../../ajan/muxfx/testdata/screen_message.json",
  import.meta.url,
);

// The JSON type of every field each object type declares. Each table must
// list exactly the type's keys, so changing a type without its table fails
// to compile, and the fixture must hold no other key.
const screenUpdateFields = {
  full: "boolean",
  cols: "number",
  rows: "number",
  cursor: "object",
  title: "string",
  mouse: "string",
  altScreen: "boolean",
  styles: "object",
  links: "object",
  lines: "object",
  history: "object",
} as const satisfies Record<keyof ScreenUpdate, string>;

const cursorFields = {
  x: "number",
  y: "number",
  visible: "boolean",
  shape: "string",
  blink: "boolean",
} as const satisfies Record<keyof ScreenCursor, string>;

const styleFields = {
  fg: "object",
  bg: "object",
  underlineColor: "object",
  flags: "number",
  underline: "number",
} as const satisfies Record<keyof ScreenStyle, string>;

const colorFields = {
  mode: "number",
  value: "number",
} as const satisfies Record<keyof ScreenColor, string>;

const linkFields = {
  link: "number",
  id: "string",
  uri: "string",
} as const satisfies Record<keyof ScreenLink, string>;

const assertFields = (
  value: object,
  fields: Readonly<Record<string, string>>,
  where: string,
): void => {
  for (const [key, field] of Object.entries(value)) {
    assert.assert(key in fields, `${where} has the undeclared field ${key}`);
    assert.assertEquals(typeof field, fields[key], `${where}.${key}`);
  }
};

const readFixture = async (): Promise<MuxServerFrame> => {
  return JSON.parse(await fs.readFile(FIXTURE, "utf8")) as MuxServerFrame;
};

const screenOf = (frame: MuxServerFrame): ScreenUpdate => {
  if (frame.t !== "screen") {
    assert.fail(`the fixture is a ${frame.t} frame`);
  }

  assert.assertEquals(Object.keys(frame).sort(), ["pane", "screen", "t"]);

  return frame.screen;
};

/** The text a row's runs paint, blank cells as spaces. */
const textOf = (runs: readonly ScreenRun[]): string => {
  return runs
    .map((run) => {
      if (typeof run === "number") {
        return " ".repeat(run);
      }

      const [text, , cells, width = 1] = run;
      const painted = [...text].length * width;

      return text + " ".repeat(Math.max(0, (cells ?? painted) - painted));
    })
    .join("");
};

nodeTest.describe("mux-protocol", () => {
  nodeTest.it(
    "types every field of a screen frame from the Go server",
    async () => {
      const screen = screenOf(await readFixture());

      assertFields(screen, screenUpdateFields, "screen");
      assertFields(screen.cursor, cursorFields, "cursor");

      for (const [i, style] of screen.styles.entries()) {
        assertFields(style, styleFields, `styles[${i}]`);

        for (const color of [style.fg, style.bg, style.underlineColor]) {
          if (color !== undefined) {
            assertFields(color, colorFields, `styles[${i}] colour`);
          }
        }
      }

      for (const [i, link] of (screen.links ?? []).entries()) {
        assertFields(link, linkFields, `links[${i}]`);
      }

      assert.assertEquals(Object.keys(screen.history ?? {}).sort(), [
        "lines",
        "reset",
      ]);
    },
  );

  nodeTest.it("reads the rows, styles and links of the frame", async () => {
    const screen = screenOf(await readFixture());

    assert.assertEquals(screen.cursor, {
      x: 3,
      y: 3,
      visible: true,
      shape: "bar",
      blink: true,
    });
    assert.assertEquals(screen.title, "fixture");
    assert.assertEquals(screen.mouse, "none");

    const rows = screen.lines.map(([row, runs, wrapped]) => ({
      row,
      text: textOf(runs),
      wrapped: wrapped === 1,
    }));
    assert.assertEquals(rows, [
      { row: 0, text: "link 界", wrapped: false },
      { row: 1, text: "a line long enough t", wrapped: false },
      { row: 2, text: "o wrap", wrapped: true },
      { row: 3, text: "end", wrapped: false },
    ]);

    const history = screen.history?.lines.map(([runs]) => textOf(runs));
    assert.assertEquals(history, ["first", "second", "red rgb curly"]);

    const coloured = screen.history?.lines[2]?.[0] ?? [];
    const red = coloured[0];
    assert.assert(typeof red !== "number" && red !== undefined);
    assert.assertEquals(screen.styles[red[1] ?? 0], {
      fg: { mode: 1, value: 1 },
      flags: 1,
    });

    const linked = screen.lines[0]?.[1][0];
    assert.assert(typeof linked !== "number" && linked !== undefined);
    assert.assertEquals(
      screen.links?.find((link) => link.link === linked[5]),
      { link: 1, id: "doc", uri: "https://example.com" },
    );
  });
});
