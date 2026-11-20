// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package muxfx

import (
	"bytes"
	"flag"
	"os"
	"testing"

	"github.com/eser/stack/pkg/ajan/muxfx/vt"
)

// The screen message in testdata/screen_message.json is what the server
// sends for a pane that printed colours, a hyperlink, a wide character, a
// wrapped line and enough lines to fill the history. The TypeScript types of
// the mux protocol (pkg/@eserstack/noskills-client/mux-protocol.ts) are
// tested against it. Regenerate it after a protocol change with:
//
//	go test ./pkg/ajan/muxfx/ -run TestScreenMessageFixture -update-screen-message

var updateScreenMessage = flag.Bool("update-screen-message", false, "rewrite testdata/screen_message.json") //nolint:gochecknoglobals // a test flag

const screenMessageFixture = "testdata/screen_message.json"

func TestScreenMessageFixture(t *testing.T) {
	t.Parallel()

	term := vt.New(20, 4, vt.WithScrollback(10))

	output := "\x1b]2;fixture\x07" + // title
		"\x1b[5 q" + // blinking bar cursor
		"first\r\nsecond\r\n" + // history once the screen scrolls
		"\x1b[1;31mred\x1b[0m \x1b[38;2;1;2;3mrgb\x1b[0m \x1b[4:3;58;5;200mcurly\x1b[0m\r\n" +
		"\x1b]8;id=doc;https://example.com\x1b\\link\x1b]8;;\x1b\\ 界\r\n" +
		"a line long enough to wrap\r\n" +
		"end"

	if _, err := term.Write([]byte(output)); err != nil {
		t.Fatalf("write: %v", err)
	}

	update, _ := buildFrame(term, &paneView{}, true, 10)

	data, err := ServerToFrontend{T: MessageScreen, Pane: "pane-1", Screen: &update}.MarshalJSON() //nolint:exhaustruct // a screen message
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}

	data = append(data, '\n')

	if *updateScreenMessage {
		if err := os.WriteFile(screenMessageFixture, data, 0o600); err != nil {
			t.Fatalf("write %s: %v", screenMessageFixture, err)
		}

		return
	}

	want, err := os.ReadFile(screenMessageFixture)
	if err != nil {
		t.Fatalf("read %s: %v", screenMessageFixture, err)
	}

	if !bytes.Equal(data, want) {
		t.Errorf("the screen message changed; rerun with -update-screen-message and check the TypeScript types\ngot  %s\nwant %s", data, want)
	}
}
