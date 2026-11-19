// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package noskillsserverfx_test

import (
	"bufio"
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/eser/stack/pkg/ajan/logfx"
	"github.com/eser/stack/pkg/ajan/noskillsserverfx"
)

func TestParseDashboardFlags(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name    string
		args    []string
		want    noskillsserverfx.DashboardFlags
		wantErr error
		anyErr  bool
	}{
		{name: "defaults", args: nil, want: noskillsserverfx.DashboardFlags{Root: "", Port: 3000, Open: false, LogLevel: "WARN"}},
		{
			name: "every flag", args: []string{"--root", "/srv/project", "--port", "4000", "--open", "--log-level", "DEBUG"},
			want: noskillsserverfx.DashboardFlags{Root: "/srv/project", Port: 4000, Open: true, LogLevel: "DEBUG"},
		},
		{
			name: "port with an equals sign", args: []string{"--port=4000"},
			want: noskillsserverfx.DashboardFlags{Root: "", Port: 4000, Open: false, LogLevel: "WARN"},
		},
		{name: "port zero", args: []string{"--port", "0"}, wantErr: noskillsserverfx.ErrDashboardPortInvalid},
		{name: "port too large", args: []string{"--port", "65536"}, wantErr: noskillsserverfx.ErrDashboardPortInvalid},
		{name: "unknown flag", args: []string{"--nope"}, anyErr: true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			got, err := noskillsserverfx.ParseDashboardFlags("web", tt.args, io.Discard)

			switch {
			case tt.anyErr:
				if err == nil {
					t.Errorf("ParseDashboardFlags(%q) = %+v, want an error", tt.args, got)
				}
			case tt.wantErr != nil:
				if !errors.Is(err, tt.wantErr) {
					t.Errorf("ParseDashboardFlags(%q) error = %v, want %v", tt.args, err, tt.wantErr)
				}
			case err != nil || got != tt.want:
				t.Errorf("ParseDashboardFlags(%q) = %+v, %v; want %+v", tt.args, got, err, tt.want)
			}
		})
	}
}

// RunDashboard prints the URL of the port it bound, opens it when asked,
// serves on it, and prints the shutdown notice and returns once ctx ends.
func TestRunDashboardServesUntilTheContextEnds(t *testing.T) {
	t.Parallel()

	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()

	stdoutReader, stdoutWriter := io.Pipe()
	opened := make(chan string, 1)
	done := make(chan error, 1)

	go func() {
		done <- noskillsserverfx.RunDashboard(ctx, &noskillsserverfx.DashboardRun{
			Root:   t.TempDir(),
			Getenv: func(string) string { return "" },
			Stdout: stdoutWriter,
			Logger: logfx.NewLogger(logfx.WithWriter(io.Discard)),
			OpenBrowser: func(_ context.Context, url string) error {
				opened <- url

				return nil
			},
			Port: 0, // the system picks the port
			Open: true,
		})
	}()

	lines := bufio.NewScanner(stdoutReader)
	if !lines.Scan() {
		t.Fatalf("no URL line: %v", lines.Err())
	}

	url, found := strings.CutPrefix(lines.Text(), "noskills web → ")
	if !found || strings.HasSuffix(url, ":0") {
		t.Fatalf("URL line = %q, want the bound port", lines.Text())
	}

	if got := <-opened; got != url {
		t.Errorf("opened %q, want %q", got, url)
	}

	request, err := http.NewRequestWithContext(ctx, http.MethodGet, url+"/manifest.json", nil)
	if err != nil {
		t.Fatal(err)
	}

	response, err := http.DefaultClient.Do(request)
	if err != nil {
		t.Fatalf("GET /manifest.json: %v", err)
	}

	_ = response.Body.Close() // only the status matters

	if response.StatusCode != http.StatusOK {
		t.Errorf("GET /manifest.json = %d, want 200", response.StatusCode)
	}

	cancel()

	// The notice, after a blank line, is written once ctx ends.
	notice := ""
	for notice == "" && lines.Scan() {
		notice = lines.Text()
	}

	if notice != "Shutting down..." {
		t.Errorf("after cancel: %q, want the shutdown notice", notice)
	}

	if err := <-done; err != nil {
		t.Errorf("RunDashboard() = %v, want nil", err)
	}
}
