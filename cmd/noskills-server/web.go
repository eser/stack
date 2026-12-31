// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/signal"
	"syscall"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/logfx"
	"github.com/eser/stack/pkg/ajan/noskillsfx"
	"github.com/eser/stack/pkg/ajan/noskillsserverfx"
)

// runWeb is `noskills-server web`: the dashboard of one project on
// 127.0.0.1, the same one `noskills web` serves.
func runWeb(args []string) int {
	flags, err := noskillsserverfx.ParseDashboardFlags("web", args, os.Stderr)
	if err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)

		if errors.Is(err, clifx.ErrUsage) {
			return clifx.ExitUsage
		}
		return 1
	}

	root, err := noskillsfx.ResolveProjectRoot(flags.Root)
	if err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)

		return 1
	}

	if !noskillsfx.IsHookInitialized(root) {
		fmt.Fprintln(os.Stderr, "noskills is not initialized. Run: noskills init")

		return 1
	}

	logger := logfx.NewLogger(logfx.WithWriter(os.Stderr), logfx.WithConfig(&logfx.Config{Level: flags.LogLevel})) //nolint:exhaustruct

	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()

	err = noskillsserverfx.RunDashboard(ctx, &noskillsserverfx.DashboardRun{ //nolint:exhaustruct // OpenBrowser defaults to the system browser
		Root:   root,
		Getenv: os.Getenv,
		Stdout: os.Stdout,
		Logger: logger,
		Port:   flags.Port,
		Open:   flags.Open,
	})
	if err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)

		return 1
	}

	return 0
}
