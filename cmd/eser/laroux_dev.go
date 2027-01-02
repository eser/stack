// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"time"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/staticfx"
)

type devOptions struct {
	dir, level          string
	port                int
	static, noHMR, open bool
}

func larouxDev(ctx context.Context, e *env, args []string) int {
	var opts devOptions
	root := &clifx.Command{ //nolint:exhaustruct
		Name:  "dev",
		Args:  "[directory]",
		Short: "Run a Laroux app or serve static files with live reload",
		Long:  "Run Laroux when laroux.config.ts or src/app/routes exists. Otherwise serve index.html or list the directory. Use --static to keep serving files even if a project appears.",
		Flags: func(fs *flag.FlagSet) {
			fs.IntVar(&opts.port, "port", 8000, "Server port")
			fs.IntVar(&opts.port, "p", 8000, "Server port")
			fs.BoolVar(&opts.static, "static", false, "Always serve static files")
			fs.BoolVar(&opts.noHMR, "no-hmr", false, "Disable live reload and mode changes")
			fs.BoolVar(&opts.open, "open", false, "Open browser")
			fs.BoolVar(&opts.open, "o", false, "Open browser")
			fs.StringVar(&opts.level, "log-level", "info", "Laroux log level")
		},
		Run: func(c *clifx.Context) error {
			if opts.port < 1 || opts.port > 65535 {
				return clifx.Usagef("port must be between 1 and 65535")
			}
			opts.dir = e.cwd
			if len(c.Args) > 0 {
				opts.dir = c.Args[0]
				if !filepath.IsAbs(opts.dir) {
					opts.dir = filepath.Join(e.cwd, opts.dir)
				}
			}
			return opts.run(c, e)
		},
	}
	app := clifx.App{Name: "eser laroux dev", Root: root, Stdin: e.stdin, Stdout: e.stdout, Stderr: e.stderr} //nolint:exhaustruct
	return app.Run(ctx, args)
}

func (o devOptions) framework() bool {
	if o.static {
		return false
	}
	config, err := os.Stat(filepath.Join(o.dir, "laroux.config.ts"))
	if err == nil && config.Mode().IsRegular() {
		return true
	}
	routes, err := os.Stat(filepath.Join(o.dir, "src", "app", "routes"))
	return err == nil && routes.IsDir()
}

// Wait for the old listener to stop before reusing its port. Two consecutive
// samples avoid switching modes during an editor's atomic save.
func (o devOptions) run(ctx context.Context, e *env) error {
	framework := o.framework()
	for {
		child, cancel := context.WithCancel(ctx)
		done := make(chan error, 1)
		go func(opts devOptions, app bool) {
			if app {
				done <- opts.startApp(child, e)
			} else {
				done <- opts.startStatic(child, e)
			}
		}(o, framework)
		changed, err := o.watch(ctx, framework, done)
		cancel()
		if !changed {
			return err
		}
		// Killing an outgoing framework process can yield a nonzero exit.
		if stopErr := <-done; stopErr != nil && !framework && !errors.Is(stopErr, context.Canceled) {
			return stopErr
		}
		if ctx.Err() != nil {
			return nil
		}
		o.open = false
		framework = !framework
	}
}

func (o devOptions) watch(ctx context.Context, framework bool, done <-chan error) (bool, error) {
	var ticks <-chan time.Time
	if !o.static && !o.noHMR {
		ticker := time.NewTicker(350 * time.Millisecond)
		defer ticker.Stop()
		ticks = ticker.C
	}
	pending := false
	for {
		select {
		case err := <-done:
			if ctx.Err() != nil {
				return false, nil
			}
			return false, err
		case <-ticks:
			changed := o.framework() != framework
			if changed && pending {
				return true, nil
			}
			pending = changed
		}
	}
}

func (o devOptions) startApp(ctx context.Context, e *env) error {
	args := []string{"dev", "--port", strconv.Itoa(o.port), "--log-level", o.level}
	if o.noHMR {
		args = append(args, "--no-hmr")
	}
	if o.open {
		args = append(args, "--open")
	}
	program := e.getenv("ESER_LAROUX_NODE")
	entry := e.getenv("ESER_LAROUX_ENTRY")
	// An app created while npx was serving files can have a local install
	// with React and build peers that the original npx cache cannot resolve.
	local := filepath.Join(o.dir, "node_modules", "eser", "dist", "laroux-server", "cli.js")
	if info, err := os.Stat(local); err == nil && info.Mode().IsRegular() {
		if program == "" {
			program, _ = e.lookPath("node")
		}
		entry = local
	}
	if program != "" && entry != "" {
		args = append([]string{"--dns-result-order=ipv4first", entry}, args...)
	} else {
		res := resolvePlugin(e, "laroux")
		if res.program == "" {
			return fmt.Errorf("laroux dev: %w", errors.New(res.message))
		}
		program = res.program
		args = append(res.args, args...)
	}
	code, err := e.runProcess(ctx, e, program, args, o.dir)
	if err != nil {
		return fmt.Errorf("start Laroux: %w", err)
	}
	if code != 0 {
		return &clifx.ExitError{Code: code, Err: nil}
	}
	return nil
}

func (o devOptions) startStatic(ctx context.Context, e *env) error {
	handler, err := staticfx.Open(o.dir, !o.noHMR)
	if err != nil {
		return fmt.Errorf("serve directory: %w", err)
	}
	defer func() { _ = handler.Close() }()
	addr := net.JoinHostPort("127.0.0.1", strconv.Itoa(o.port))
	var lc net.ListenConfig
	listener, err := lc.Listen(ctx, "tcp", addr)
	if err != nil {
		return fmt.Errorf("listen on %s: %w", addr, err)
	}
	server := &http.Server{Handler: handler, ReadHeaderTimeout: 5 * time.Second} //nolint:exhaustruct
	stop := context.AfterFunc(ctx, func() { _ = server.Close() })
	defer stop()
	url := "http://" + addr + "/"
	_, _ = fmt.Fprintf(e.stdout, "Serving %s at %s\n", o.dir, url)
	if o.open {
		if err := openBrowser(ctx, e, url); err != nil {
			_ = listener.Close()
			return err
		}
	}
	if err := server.Serve(listener); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return fmt.Errorf("serve static files: %w", err)
	}
	return nil
}
