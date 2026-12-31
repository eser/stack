// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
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
			program, args := "xdg-open", []string{websiteURL}
			switch e.goos {
			case "darwin":
				program = "open"
			case "windows":
				// The first quoted argument to start is the window title.
				program, args = "cmd", []string{"/c", "start", "", websiteURL}
			}

			code, err := e.runProcess(c, e, program, args, e.cwd)
			if err != nil {
				return fmt.Errorf("open %s: %w", websiteURL, err)
			}

			if code != 0 {
				return fmt.Errorf("open %s: %w %d", websiteURL, errBrowserExit, code)
			}

			return nil
		},
	}
}
