// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

//go:build !wasip1

package main

import (
	"encoding/json"
	"sync"

	"github.com/eser/stack/pkg/ajan/muxfx/vt"
)

var (
	terminalMu sync.Mutex
	terminals  = make(map[string]*vt.Terminal)
)

type terminalRequest struct {
	Handle   string `json:"handle"`
	Rows     int    `json:"rows"`
	Cols     int    `json:"cols"`
	Data     string `json:"data"`
	Close    bool   `json:"close"`
	Snapshot bool   `json:"snapshot"`
}

type terminalCell struct {
	Text  string   `json:"text,omitempty"`
	Width int      `json:"width"`
	Flags vt.Flags `json:"flags,omitempty"`
	FG    uint32   `json:"fg,omitempty"`
	BG    uint32   `json:"bg,omitempty"`
}

// Pack the colour mode above the 24 colour bits and omit trailing blanks.
func terminalLines(term *vt.Terminal) [][]terminalCell {
	lines := make([][]terminalCell, term.Rows())
	for row := range lines {
		end := term.Cols()
		for end > 0 {
			cell := term.Cell(row, end-1)
			if cell.Content != "" || cell.Width != 1 || !cell.Attrs.IsDefault() {
				break
			}
			end--
		}
		line := make([]terminalCell, end)
		for col := range line {
			cell := term.Cell(row, col)
			attrs := cell.Attrs
			line[col] = terminalCell{Text: cell.Content, Width: cell.Width, Flags: attrs.Flags,
				FG: uint32(attrs.Fg.Mode)<<24 | attrs.Fg.Value, BG: uint32(attrs.Bg.Mode)<<24 | attrs.Bg.Value}
		}
		lines[row] = line
	}
	return lines
}

func bridgeTerminal(requestJSON string) string {
	var req terminalRequest
	if err := json.Unmarshal([]byte(requestJSON), &req); err != nil {
		return marshalResponse(map[string]string{"error": err.Error()})
	}
	terminalMu.Lock()
	defer terminalMu.Unlock()
	if req.Close {
		delete(terminals, req.Handle)
		return "{}"
	}
	if req.Rows < 1 || req.Cols < 1 || req.Rows > 4096 || req.Cols > 4096 || req.Rows*req.Cols > 262144 {
		return marshalResponse(map[string]string{"error": "invalid terminal dimensions"})
	}
	term := terminals[req.Handle]
	switch {
	case req.Handle == "":
		if len(terminals) >= 256 {
			return marshalResponse(map[string]string{"error": "terminal limit reached"})
		}
		term = vt.New(req.Cols, req.Rows)
		req.Handle = newHandle("vt")
		terminals[req.Handle] = term
	case term == nil:
		return marshalResponse(map[string]string{"error": "unknown terminal handle"})
	case term.Rows() != req.Rows || term.Cols() != req.Cols:
		term.Resize(req.Cols, req.Rows)
	}
	term.WriteString(req.Data)
	result := map[string]any{"handle": req.Handle, "cursor": term.Cursor(), "alternate": term.AltScreen()}
	if req.Snapshot {
		result["lines"] = terminalLines(term)
	}
	return marshalResponse(result)
}

func init() {
	register("terminal", bridgeTerminal)
	registerShutdownDrain(func() shutdownStep {
		terminalMu.Lock()
		clear(terminals)
		terminalMu.Unlock()
		return shutdownStep{} //nolint:exhaustruct
	})
}
