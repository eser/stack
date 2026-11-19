// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The mux frames that ride inside `mux` events and commands, the types
 * `@eserstack/mux` exported before it was removed. The server side is
 * pkg/ajan/muxfx/protocol.go.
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

/** The rows and columns the server reserves around the panes. */
export type Chrome = {
  readonly tabBarRows: number;
  readonly statusBarRows: number;
  readonly leftCols?: number;
  readonly rightCols?: number;
  readonly topRows?: number;
  readonly bottomRows?: number;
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

/** The parts of the scene that changed; a full scene sets every field. */
export type SceneDelta = {
  mode?: InputMode;
  activeTab?: number;
  focusedPane?: PaneId | null;
  viewport?: Viewport;
  tabs?: readonly SceneTab[];
  panes?: readonly ScenePane[];
  chrome?: Chrome;
};

/** A mux server → frontend frame. */
export type MuxServerFrame =
  | { readonly t: "scene"; readonly full: boolean; readonly delta: SceneDelta }
  | { readonly t: "output"; readonly pane: PaneId; readonly data: string }
  | { readonly t: "exit"; readonly code: number };

/** A mux frontend → server frame. */
export type MuxFrontendFrame =
  | { readonly t: "attach"; readonly viewport: Viewport }
  | { readonly t: "action"; readonly action: Action }
  | { readonly t: "resize"; readonly viewport: Viewport };
