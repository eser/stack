// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"strings"
	"testing"
)

// web refuses before it listens: an uninitialized project, a bad port.
// --help prints the flags and succeeds.
func TestWebRefusesBeforeItListens(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name       string
		args       []string
		initialize bool
		wantCode   int
		wantStdout string
		wantStderr string
	}{
		{name: "uninitialized", args: []string{"web"}, wantCode: 1, wantStdout: "noskills is not initialized."},
		{name: "port out of range", args: []string{"web", "--port=70000"}, initialize: true, wantCode: 1, wantStderr: "--port 70000 is not a port number"},
		{name: "help", args: []string{"web", "--help"}, initialize: true, wantCode: 0, wantStderr: "-port"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			root := t.TempDir()
			if tt.initialize {
				root = initializedProject(t, "IDLE")
			}

			te := newTestEnv(t, root)

			code := run(context.Background(), te.env, tt.args)
			if code != tt.wantCode {
				t.Errorf("run(%q) = %d, want %d; stderr %q", tt.args, code, tt.wantCode, te.stderr)
			}

			if !strings.Contains(te.stdout.String(), tt.wantStdout) {
				t.Errorf("stdout = %q, want it to contain %q", te.stdout, tt.wantStdout)
			}

			if !strings.Contains(te.stderr.String(), tt.wantStderr) {
				t.Errorf("stderr = %q, want it to contain %q", te.stderr, tt.wantStderr)
			}
		})
	}
}
