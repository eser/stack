// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import type { ResponseOf } from "@eserstack/ajan/ffi/bindings";
import * as client from "@eserstack/ajan/ffi/client";

export const COLOR_MODE_DEFAULT = 0;
export const COLOR_MODE_16 = 0x1000000;
export const COLOR_MODE_256 = 0x2000000;
export const COLOR_MODE_RGB = 0x3000000;

export type TerminalFrame = ResponseOf<"terminal">;
export type TerminalBackend = (request: {
  readonly handle?: string;
  readonly rows?: number;
  readonly cols?: number;
  readonly data?: string;
  readonly snapshot?: boolean;
  readonly close?: boolean;
}) => TerminalFrame;

export const nativeTerminal: TerminalBackend = (request) =>
  client.requireLibSync().call("terminal", request);

type Lines = NonNullable<TerminalFrame["lines"]>;
type Cell = Lines[number][number];

const bufferCell = (cell?: Cell) => ({
  getChars: () => cell?.text ?? "",
  getWidth: () => cell?.width ?? 1,
  getFgColorMode: () => (cell?.fg ?? 0) & 0xff000000,
  getFgColor: () => (cell?.fg ?? 0) & 0xffffff,
  getBgColorMode: () => (cell?.bg ?? 0) & 0xff000000,
  getBgColor: () => (cell?.bg ?? 0) & 0xffffff,
  isBold: () => (cell?.flags ?? 0) & 1,
  isDim: () => (cell?.flags ?? 0) & 2,
  isItalic: () => (cell?.flags ?? 0) & 4,
  isUnderline: () => (cell?.flags ?? 0) & 8,
});
export interface BufferCell {
  getChars(): string;
  getWidth(): number;
  getFgColorMode(): number;
  getFgColor(): number;
  getBgColorMode(): number;
  getBgColor(): number;
  isBold(): number;
  isDim(): number;
  isItalic(): number;
  isUnderline(): number;
}

const bufferLine = (line: Lines[number], cols: number) => ({
  length: cols,
  getCell: (col: number) =>
    col >= 0 && col < cols ? bufferCell(line[col]) : undefined,
  translateToString: (trimRight = false, start = 0, end = cols) => {
    let text = "";
    for (let col = Math.max(0, start); col < Math.min(cols, end); col++) {
      const cell = line[col];
      if (cell?.width !== 0)
        text += cell?.text === "" ? " " : (cell?.text ?? " ");
    }
    return trimRight ? text.trimEnd() : text;
  },
});

export interface XTermBuffer {
  readonly length: number;
  getCell(col: number): BufferCell | undefined;
  translateToString(trimRight?: boolean, start?: number, end?: number): string;
}
export interface TerminalBuffer {
  readonly cursorX: number;
  readonly cursorY: number;
  readonly type: "normal" | "alternate";
  readonly length: number;
  getLine(row: number): XTermBuffer | undefined;
}

const cleanup = new FinalizationRegistry<{
  backend: TerminalBackend;
  handle: string;
}>(({ backend, handle }) => {
  try {
    backend({ handle, close: true });
  } catch {
    /* The bridge may have shut down. */
  }
});

/** A PTY screen. Writes advance the parser immediately. Only readers pull cells. */
export class VTerminal {
  readonly #backend: TerminalBackend;
  readonly #handle: string;
  #frame: TerminalFrame;
  #rows: number;
  #cols: number;
  #closed = false;
  #dirty = new Set<number>();
  #previous: string[] = [];

  constructor(
    rows: number,
    cols: number,
    backend: TerminalBackend = nativeTerminal,
  ) {
    this.#backend = backend;
    const frame = backend({ rows, cols });
    if (!frame.handle || frame.error)
      throw new Error(frame.error ?? "Missing terminal handle");
    this.#handle = frame.handle;
    this.#frame = frame;
    this.#rows = rows;
    this.#cols = cols;
    cleanup.register(this, { backend, handle: this.#handle }, this);
  }

  #update(rows: number, cols: number, data: string, snapshot = false): void {
    if (this.#closed) throw new Error("Terminal closed");
    const frame = this.#backend({
      handle: this.#handle,
      rows,
      cols,
      data,
      snapshot,
    });
    if (frame.error) throw new Error(frame.error);
    this.#frame = frame;
  }

  get #lines(): Lines {
    if (this.#frame.lines === undefined)
      this.#update(this.rows, this.cols, "", true);
    if (!this.#frame.lines) throw new Error("Missing terminal snapshot");
    return this.#frame.lines;
  }

  write(data: string): void {
    this.#update(this.rows, this.cols, data);
  }
  writeAsync(data: string): Promise<void> {
    return Promise.try(() => this.write(data));
  }
  resize(rows: number, cols: number): void {
    this.#update(rows, cols, "");
    this.#rows = rows;
    this.#cols = cols;
    this.markAllDirty();
  }
  get rows(): number {
    return this.#rows;
  }
  get cols(): number {
    return this.#cols;
  }
  get cursorCol(): number {
    return this.#frame.cursor?.x ?? 0;
  }
  get cursorRow(): number {
    return this.#frame.cursor?.y ?? 0;
  }
  get cursorVisible(): boolean {
    return !this.#frame.cursor?.hidden;
  }

  get activeBuffer(): TerminalBuffer {
    const lines = this.#lines;
    const cols = this.cols;
    return {
      cursorX: this.cursorCol,
      cursorY: this.cursorRow,
      type: this.#frame.alternate ? "alternate" : "normal",
      length: this.rows,
      getLine: (row: number) => {
        const line = lines[row];
        return line === undefined ? undefined : bufferLine(line, cols);
      },
    };
  }

  getDirtyLines(): ReadonlySet<number> {
    const dirty = new Set(this.#dirty);
    this.#lines.forEach((line, row) => {
      if (this.#previous[row] !== JSON.stringify(line)) dirty.add(row);
    });
    dirty.add(this.cursorRow);
    return dirty;
  }
  clearDirty(): void {
    this.#previous = this.#lines.map((line) => JSON.stringify(line));
    this.#dirty.clear();
  }
  markAllDirty(): void {
    this.#previous = [];
  }
  markLineDirty(row: number): void {
    this.#dirty.add(row);
  }
  getScreen(): VTerminal {
    return this;
  }
  getCursor(): { row: number; col: number; visible: boolean } {
    return {
      row: this.cursorRow,
      col: this.cursorCol,
      visible: this.cursorVisible,
    };
  }
  close(): void {
    if (this.#closed) return;
    this.#backend({ handle: this.#handle, close: true });
    cleanup.unregister(this);
    this.#closed = true;
  }
  [Symbol.dispose](): void {
    this.close();
  }
}
