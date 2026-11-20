// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The mux frames that ride inside `mux` events and commands, as the Go mux
 * server writes and reads them (pkg/ajan/muxfx/protocol.go). The server
 * emulates every pane and sends what it shows in `screen` frames, so a
 * frontend parses no VT sequences.
 *
 * @module
 */

/** Stable identifier for a pane (e.g. "pane-3"). */
export type PaneId = string;

/** What runs in a pane; every pane the server opens is `"terminal"`. */
export type PaneKind = "terminal" | "agent";

/** A rectangle in terminal cells, 0-based. */
export type Geom = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

/** A client's terminal size in character cells. */
export type Viewport = {
  readonly cols: number;
  readonly rows: number;
};

/**
 * Split arrangement: `"vertical"` puts panes side by side, `"horizontal"`
 * stacks them.
 */
export type SplitDirection = "vertical" | "horizontal";

/** Cardinal direction for focus movement and resizing. */
export type Direction = "up" | "down" | "left" | "right";

/** Scrollback navigation action. */
export type ScrollAction =
  | "up"
  | "down"
  | "pageUp"
  | "pageDown"
  | "home"
  | "end";

/** Keybinding mode (determines how keys are interpreted). */
export type InputMode =
  | "normal"
  | "pane"
  | "tab"
  | "resize"
  | "scroll"
  | "locked";

/** An engine action, the vocabulary a frontend sends to the server. */
export type Action =
  | { readonly type: "switchMode"; readonly mode: InputMode }
  | { readonly type: "splitPane"; readonly direction: SplitDirection }
  | {
      readonly type: "newPane";
      readonly direction?: SplitDirection;
      readonly kind?: PaneKind;
      readonly command?: string;
      readonly args?: readonly string[];
      readonly cwd?: string;
      readonly title?: string;
      readonly meta?: Readonly<Record<string, string>>;
    }
  | { readonly type: "closeFocusedPane" }
  | { readonly type: "focusDirection"; readonly direction: Direction }
  | { readonly type: "focusNext" }
  | { readonly type: "focusPrev" }
  | { readonly type: "focusPane"; readonly pane: PaneId }
  | { readonly type: "toggleFullscreen" }
  | {
      readonly type: "resizePane";
      readonly direction: Direction;
      readonly step?: number;
    }
  | {
      readonly type: "newTab";
      readonly kind?: PaneKind;
      readonly command?: string;
      readonly args?: readonly string[];
      readonly cwd?: string;
      readonly title?: string;
      readonly meta?: Readonly<Record<string, string>>;
    }
  | { readonly type: "closeTab"; readonly index?: number }
  | { readonly type: "gotoTab"; readonly index: number }
  | { readonly type: "nextTab" }
  | { readonly type: "prevTab" }
  | { readonly type: "scroll"; readonly action: ScrollAction }
  | { readonly type: "writeInput"; readonly data: string }
  | {
      readonly type: "writeToPane";
      readonly pane: PaneId;
      readonly data: string;
    }
  | {
      readonly type: "resizeViewport";
      readonly cols: number;
      readonly rows: number;
    }
  | {
      readonly type: "paneExited";
      readonly pane: PaneId;
      readonly code: number;
    }
  | { readonly type: "detach" }
  | { readonly type: "quit" };

/**
 * The rows and columns the server reserves around the panes: the tab bar,
 * the status bar and the decoration bands on each side.
 */
export type Chrome = {
  readonly tabBarRows: number;
  readonly statusBarRows: number;
  readonly leftCols: number;
  readonly rightCols: number;
  readonly topRows: number;
  readonly bottomRows: number;
};

/** A pane as the frontend needs to place and label it. */
export type ScenePane = {
  readonly id: PaneId;
  readonly kind: PaneKind;
  readonly title: string;
  readonly geom: Geom;
  readonly focused: boolean;
  readonly exited: boolean;
};

/** A tab as the frontend needs to show it in the tab bar. */
export type SceneTab = {
  readonly id: string;
  readonly name: string;
};

/**
 * The parts of the scene that changed; a full scene sets every field. A
 * `focusedPane` of `null` means the focus moved to no pane.
 */
export type SceneDelta = {
  readonly mode?: InputMode;
  readonly activeTab?: number;
  readonly focusedPane?: PaneId | null;
  readonly viewport?: Viewport;
  readonly tabs?: readonly SceneTab[];
  readonly panes?: readonly ScenePane[];
  readonly chrome?: Chrome;
};

/**
 * A colour of a screen style: `mode` 1 is one of the 16 ANSI colours
 * (`value` 0-15), 2 an xterm 256-colour index (0-255) and 3 a 24-bit colour
 * (`value` is 0xRRGGBB). The default colour is left out of the style.
 */
export type ScreenColor = {
  readonly mode: 1 | 2 | 3;
  readonly value: number;
};

/**
 * An entry of a screen frame's style table; fields at their default are left
 * out, so `{}` is the default style. `flags` is a bit set: 1 bold, 2 dim,
 * 4 italic, 8 underline, 16 blink, 32 inverse, 64 invisible,
 * 128 strikethrough, 256 overline. `underline` is 1 single, 2 double,
 * 3 curly, 4 dotted or 5 dashed.
 */
export type ScreenStyle = {
  readonly fg?: ScreenColor;
  readonly bg?: ScreenColor;
  readonly underlineColor?: ScreenColor;
  readonly flags?: number;
  readonly underline?: 1 | 2 | 3 | 4 | 5;
};

/**
 * A stretch of cells of one style. A number is that many blank cells in the
 * default style. An array is `[text, style, cells, width, cluster, link]`
 * without the trailing elements at their defaults: `style` indexes the
 * frame's `styles` (default 0); `cells` is how many columns the run covers
 * (default: the characters of `text` times `width`); `width` is each cell's
 * width, 0 for the leftover of a cut wide character and 2 for a wide one
 * (default 1); `cluster` 1 says `text` is one cell's grapheme cluster;
 * `link` names an entry of the frame's `links` (default 0, no link).
 */
export type ScreenRun =
  | number
  | readonly [
      text: string,
      style?: number,
      cells?: number,
      width?: 0 | 1 | 2,
      cluster?: 0 | 1,
      link?: number,
    ];

/**
 * One screen row: its index, its runs from column 0 (the columns after them
 * are blank) and a third element 1 when the text wrapped into it from the
 * row above.
 */
export type ScreenLine = readonly [
  row: number,
  runs: readonly ScreenRun[],
  wrapped?: 1,
];

/** One history line: its runs and a second element 1 when it wrapped. */
export type ScreenHistoryLine = readonly [
  runs: readonly ScreenRun[],
  wrapped?: 1,
];

/**
 * The cursor of a screen frame. `shape` and `blink` are absent when the
 * program left them to the frontend.
 */
export type ScreenCursor = {
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
  readonly shape?: "block" | "underline" | "bar";
  readonly blink?: boolean;
};

/** A hyperlink the runs of a screen frame name by `link` (OSC 8). */
export type ScreenLink = {
  readonly link: number;
  /** The program's `id=` parameter. */
  readonly id?: string;
  /** As the program sent it: check its scheme before opening it. */
  readonly uri: string;
};

/**
 * What one pane shows. A `full` update replaces the frontend's copy of the
 * pane: `lines` holds every row and `history` resets the history. Otherwise
 * `lines` holds the rows that changed and `history`, when present, the lines
 * added to the history; apply `history` before `lines`. History lines are
 * oldest first.
 */
export type ScreenUpdate = {
  readonly full: boolean;
  readonly cols: number;
  readonly rows: number;
  readonly cursor: ScreenCursor;
  readonly title: string;
  /** The mouse protocol the program asked for. */
  readonly mouse: "none" | "x10" | "vt200" | "drag" | "any";
  readonly altScreen: boolean;
  readonly styles: readonly ScreenStyle[];
  readonly links?: readonly ScreenLink[];
  readonly lines: readonly ScreenLine[];
  readonly history?: {
    readonly reset?: true;
    readonly lines: readonly ScreenHistoryLine[];
  };
};

/** A mux server → frontend frame. */
export type MuxServerFrame =
  | { readonly t: "scene"; readonly full: boolean; readonly delta: SceneDelta }
  | {
      readonly t: "screen";
      readonly pane: PaneId;
      readonly screen: ScreenUpdate;
    }
  | { readonly t: "exit"; readonly code: number };

/** The modifier keys held during a key or mouse event. */
export type Modifiers = {
  readonly shift?: boolean;
  readonly alt?: boolean;
  readonly ctrl?: boolean;
  readonly meta?: boolean;
};

/**
 * A key press. `key` and `code` are a browser KeyboardEvent's (`"ArrowUp"`,
 * `"KeyA"`); `text` is what the key produces on the user's layout. `alt`
 * means meta: a frontend that lets AltGr or Option compose characters sends
 * the composed text with `alt` and `ctrl` cleared.
 */
export type KeyInput = Modifiers & {
  readonly key: string;
  readonly code?: string;
  readonly text?: string;
};

/**
 * A mouse event inside a pane. `row` and `col` are the 0-based cell inside
 * the pane's content; `x` and `y` the 0-based pixel offset, which only the
 * SGR-pixels encoding reports.
 */
export type MouseInput = Modifiers & {
  readonly kind: "press" | "release" | "move" | "wheel";
  /** Absent for a move with no button held. */
  readonly button?: "left" | "middle" | "right";
  readonly wheel?: "up" | "down" | "left" | "right";
  readonly row: number;
  readonly col: number;
  readonly x?: number;
  readonly y?: number;
};

/**
 * A mux frontend → server frame. `attach` and `resize` report the
 * frontend's size; the server answers `attach` with a full scene and a full
 * screen of every pane. `key`, `paste`, `mouse` and `focus` go to `pane`, or
 * to the focused pane of the active tab when it is absent. The server
 * ignores `capabilities`.
 */
export type MuxFrontendFrame =
  | {
      readonly t: "attach";
      readonly viewport: Viewport;
      readonly capabilities?: readonly string[];
    }
  | { readonly t: "action"; readonly action: Action }
  | { readonly t: "resize"; readonly viewport: Viewport }
  | { readonly t: "key"; readonly pane?: PaneId; readonly key: KeyInput }
  | {
      readonly t: "paste";
      readonly pane?: PaneId;
      readonly paste: { readonly text: string };
    }
  | { readonly t: "mouse"; readonly pane?: PaneId; readonly mouse: MouseInput }
  | {
      readonly t: "focus";
      readonly pane?: PaneId;
      readonly focus: { readonly focused: boolean };
    };
