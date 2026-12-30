// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * @module @eserstack/shell/vterm
 *
 * Virtual terminal emulator backed by Go's muxfx/vt through Ajan.
 */

export {
  VTerminal,
  nativeTerminal,
  type TerminalBackend,
  type TerminalBuffer,
  type TerminalFrame,
  type BufferCell,
  type XTermBuffer,
  COLOR_MODE_DEFAULT,
  COLOR_MODE_16,
  COLOR_MODE_256,
  COLOR_MODE_RGB,
} from "./terminal.ts";
export {
  type RenderOptions,
  renderScreen,
  type RenderState,
} from "./renderer.ts";
