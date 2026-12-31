// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package noskillsserverfx

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"net"
	"os/exec"
	"runtime"
	"strconv"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/logfx"
)

// Environment variables of the dashboard, read by `noskills web` and
// `noskills-server web`.
const (
	EnvDashboardToken       = "NOSKILLS_WEB_TOKEN"
	EnvDashboardDebugErrors = "NOSKILLS_WEB_DEBUG_ERRORS"
)

// ErrDashboardPortInvalid is returned by ParseDashboardFlags for a --port
// outside 1 to 65535.
var ErrDashboardPortInvalid = errors.New("not a port number; pass an integer from 1 to 65535")

// DashboardFlags are the flags of `noskills web` and `noskills-server web`.
type DashboardFlags struct {
	// Root is the project root as given; "" lets the command find it.
	Root string
	// Port is the port to listen on, on 127.0.0.1.
	Port int
	// Open opens the dashboard in the default browser.
	Open bool
	// LogLevel is the logfx level of the dashboard's logger.
	LogLevel string
}

// ParseDashboardFlags parses the dashboard flags of the command name,
// writing usage and parse errors to output.
func ParseDashboardFlags(name string, args []string, output io.Writer) (DashboardFlags, error) {
	fs := flag.NewFlagSet(name, flag.ContinueOnError)
	fs.SetOutput(output)

	root := fs.String("root", "", "project root (default: the nearest directory with .eser/, else the working directory)")
	port := fs.Int("port", DashboardDefaultPort, "port to listen on, on 127.0.0.1")
	open := fs.Bool("open", false, "open the dashboard in the default browser")
	logLevel := fs.String("log-level", "WARN", "log level: DEBUG, INFO, WARN, ERROR")

	if err := fs.Parse(args); err != nil {
		return DashboardFlags{}, fmt.Errorf("parse the %s flags: %w", name, err)
	}

	if err := clifx.ValidateArgs("", fs.Args()); err != nil {
		return DashboardFlags{}, fmt.Errorf("%s: %w", name, err)
	}

	if *port < 1 || *port > 65535 {
		return DashboardFlags{}, fmt.Errorf("--port %d is %w", *port, ErrDashboardPortInvalid)
	}

	return DashboardFlags{Root: *root, Port: *port, Open: *open, LogLevel: *logLevel}, nil
}

// DashboardRun is one run of the dashboard from a command line.
type DashboardRun struct {
	// Root is the resolved project root; the command has checked that
	// noskills is initialized there.
	Root string
	// Getenv reads EnvDashboardToken and EnvDashboardDebugErrors.
	Getenv func(key string) string
	// Stdout gets the URL line and the shutdown notice.
	Stdout io.Writer
	// Logger logs the dashboard's requests and faults.
	Logger *logfx.Logger
	// OpenBrowser opens the URL when Open is set; nil uses OpenInBrowser.
	OpenBrowser func(ctx context.Context, url string) error
	// Port is the port to listen on, on 127.0.0.1; 0 lets the system pick
	// one, and the URL line names it.
	Port int
	// Open opens the dashboard in the default browser once it listens.
	Open bool
}

// RunDashboard serves the dashboard of run.Root on 127.0.0.1 until ctx ends,
// the way `noskills web` served it from TypeScript: it prints the URL, opens
// the browser when asked, and prints a notice when ctx ends.
func RunDashboard(ctx context.Context, run *DashboardRun) error {
	debugErrors := run.Getenv(EnvDashboardDebugErrors)

	dashboard, err := NewDashboard(&DashboardConfig{ //nolint:exhaustruct
		Root:        run.Root,
		Token:       run.Getenv(EnvDashboardToken),
		DebugErrors: debugErrors == "1" || debugErrors == "true",
	}, run.Logger)
	if err != nil {
		return err
	}

	listener, err := ListenDashboard(ctx, run.Port)
	if err != nil {
		return err
	}

	// The bound port, which differs from run.Port when that is 0.
	port := run.Port
	if addr, ok := listener.Addr().(*net.TCPAddr); ok {
		port = addr.Port
	}

	url := "http://localhost:" + strconv.Itoa(port)
	_, _ = fmt.Fprintf(run.Stdout, "noskills web → %s\n", url) // a terminal line; nothing to do if it fails

	if run.Open {
		openBrowser := run.OpenBrowser
		if openBrowser == nil {
			openBrowser = OpenInBrowser
		}

		// A convenience: the URL is printed above when it cannot open.
		_ = openBrowser(ctx, url)
	}

	stopNotice := context.AfterFunc(ctx, func() {
		_, _ = fmt.Fprintln(run.Stdout, "\nShutting down...") // a terminal line, as above
	})
	defer stopNotice()

	return dashboard.Serve(ctx, listener)
}

// OpenInBrowser opens url in the default browser. On Windows, start is a
// cmd built-in, and its first quoted argument is a window title.
func OpenInBrowser(ctx context.Context, url string) error {
	var cmd *exec.Cmd

	switch runtime.GOOS {
	case "darwin":
		cmd = exec.CommandContext(ctx, "open", url)
	case "windows":
		cmd = exec.CommandContext(ctx, "cmd", "/c", "start", "", url)
	default:
		cmd = exec.CommandContext(ctx, "xdg-open", url)
	}

	if err := cmd.Run(); err != nil {
		return fmt.Errorf("open %s in the browser: %w", url, err)
	}

	return nil
}
