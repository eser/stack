// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"errors"
	"fmt"

	"github.com/eser/stack/pkg/ajan/clifx"
)

const websiteURL = "https://eser.dev"

var errBrowserExit = errors.New("browser launcher exited with status")

func webCommand(e *env) *clifx.Command {
	return &clifx.Command{ //nolint:exhaustruct
		Name:  "web",
		Short: "Open " + websiteURL + " in the default browser",
		Run: func(c *clifx.Context) error {
			return openBrowser(c, e, websiteURL)
		},
	}
}

func openBrowser(ctx context.Context, e *env, url string) error {
	program, args := "xdg-open", []string{url}
	switch e.goos {
	case "darwin":
		program = "open"
	case "windows":
		// The first quoted argument to start is the window title.
		program, args = "cmd", []string{"/c", "start", "", url}
	}

	code, err := e.runProcess(ctx, e, program, args, e.cwd)
	if err != nil {
		return fmt.Errorf("open %s: %w", url, err)
	}

	if code != 0 {
		return fmt.Errorf("open %s: %w %d", url, errBrowserExit, code)
	}

	return nil
}
