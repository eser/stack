// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"errors"
	"flag"
	"fmt"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/logfx"
	"github.com/eser/stack/pkg/ajan/noskillsfx"
	"github.com/eser/stack/pkg/ajan/noskillsserverfx"
)

// runWeb is `noskills web [--port N] [--open] [--root DIR] [--log-level L]`:
// the browser dashboard of the project on 127.0.0.1 until ctx ends.
func runWeb(ctx context.Context, e *env, args []string) int {
	flags, err := noskillsserverfx.ParseDashboardFlags("web", args, e.stderr)
	if errors.Is(err, flag.ErrHelp) {
		return clifx.ExitOK
	}

	if err != nil {
		_, _ = fmt.Fprintf(e.stderr, "error: %v\n", err) // the exit code reports the failure too

		if errors.Is(err, clifx.ErrUsage) {
			return clifx.ExitUsage
		}
		return clifx.ExitFailure
	}

	l := &lifecycleRun{e: e, args: args, warned: map[string]bool{}} //nolint:exhaustruct // mu is ready as is

	root := l.projectRoot()
	if flags.Root != "" {
		root, err = noskillsfx.ResolveProjectRoot(flags.Root)
		if err != nil {
			_, _ = fmt.Fprintf(e.stderr, "error: %v\n", err) // the exit code reports the failure too

			return clifx.ExitFailure
		}
	}

	if !noskillsfx.IsHookInitialized(root) {
		writeln(e.stdout, red("noskills is not initialized."), " Run: ", bold(l.prefixOf(root)+" init"))

		return clifx.ExitFailure
	}

	logger := logfx.NewLogger(logfx.WithWriter(e.stderr), logfx.WithConfig(&logfx.Config{Level: flags.LogLevel})) //nolint:exhaustruct

	err = noskillsserverfx.RunDashboard(ctx, &noskillsserverfx.DashboardRun{ //nolint:exhaustruct // OpenBrowser defaults to the system browser
		Root:   root,
		Getenv: e.getenv,
		Stdout: e.stdout,
		Logger: logger,
		Port:   flags.Port,
		Open:   flags.Open,
	})
	if err != nil {
		_, _ = fmt.Fprintf(e.stderr, "error: %v\n", err) // the exit code reports the failure too

		return clifx.ExitFailure
	}

	return clifx.ExitOK
}
