// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"testing/synctest"
	"time"

	"github.com/eser/stack/pkg/ajan/clifx"
)

func TestLarouxDev(t *testing.T) {
	t.Parallel()
	e := testEnv(t)
	for _, args := range [][]string{{"--port", "0"}, {"--port", "65536"}, {"one", "two"}, {"--unknown"}} {
		if code := run(t.Context(), e, append([]string{"laroux", "dev"}, args...)); code != clifx.ExitUsage {
			t.Fatalf("%v: %d", args, code)
		}
	}
	if code := run(t.Context(), e, []string{"laroux", "dev", "--help"}); code != 0 {
		t.Fatal(code)
	}
	app := filepath.Join(e.cwd, "app")
	if err := os.MkdirAll(filepath.Join(app, "src", "app", "routes"), 0750); err != nil {
		t.Fatal(err)
	}
	e.getenv = func(key string) string {
		return map[string]string{"ESER_LAROUX_NODE": "node", "ESER_LAROUX_ENTRY": "cli.js"}[key]
	}
	called := false
	e.runProcess = func(_ context.Context, _ *env, name string, args []string, dir string) (int, error) {
		called = true
		if name != "node" || dir != app || !slices.Equal(args, []string{"--dns-result-order=ipv4first", "cli.js", "dev", "--port", "9123", "--log-level", "debug", "--no-hmr", "--open"}) {
			t.Errorf("%s %v in %q", name, args, dir)
		}
		return 0, nil
	}
	if code := run(t.Context(), e, strings.Fields("laroux dev app -p 9123 --log-level debug --no-hmr -o")); code != 0 || !called {
		t.Fatalf("exit %d: %v", code, e.stderr)
	}
}

func TestLarouxMode(t *testing.T) {
	t.Parallel()
	opts := devOptions{dir: t.TempDir()} //nolint:exhaustruct
	if opts.framework() {
		t.Fatal("empty folder selected the framework")
	}
	file := filepath.Join(opts.dir, "laroux.config.ts")
	if err := os.WriteFile(file, nil, 0600); err != nil {
		t.Fatal(err)
	}
	if !opts.framework() {
		t.Fatal("config was ignored")
	}
	opts.static = true
	if opts.framework() {
		t.Fatal("--static must not execute a project")
	}
}

func TestLarouxWatch(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	synctest.Test(t, func(t *testing.T) {
		opts := devOptions{dir: dir} //nolint:exhaustruct
		file := filepath.Join(dir, "laroux.config.ts")
		for _, framework := range []bool{false, true} {
			if framework {
				if err := os.Remove(file); err != nil {
					t.Fatal(err)
				}
			} else if err := os.WriteFile(file, nil, 0600); err != nil {
				t.Fatal(err)
			}
			start := time.Now()
			changed, err := opts.watch(t.Context(), framework, nil)
			if !changed || err != nil || time.Since(start) < 700*time.Millisecond {
				t.Fatalf("mode change %v: %v", changed, err)
			}
		}
	})
}
