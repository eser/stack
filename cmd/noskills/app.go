// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"os/exec"
	"slices"
	"time"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/noskillsfx"
)

// env is everything the CLI reads from or does to the outside world, so
// tests run it against buffers, temp dirs and fake programs.
type env struct {
	stdin  io.Reader
	stdout io.Writer
	stderr io.Writer

	getenv     func(key string) string
	lookupEnv  func(key string) (string, bool)
	environ    func() []string
	lookPath   func(file string) (string, error)
	executable func() (string, error)

	cwd     string
	goos    string
	version string

	now         func() time.Time
	randomToken func() (string, error)
	isAlive     func(pid int) bool
	runGit      noskillsfx.GitRunner

	// runShell runs a verification command line.
	runShell noskillsfx.ShellRunner
	// rawInput puts a terminal stdin in raw mode for a prompt and returns
	// what restores it; it does nothing for other input.
	rawInput func() (restore func())
	// ollamaReachable reports whether a local Ollama answers.
	ollamaReachable func(ctx context.Context) bool
	// exit ends the process, as a prompt's Ctrl+C does.
	exit func(code int)

	// agent is what `noskills run` drives; nil means the real process
	// (systemRunPorts).
	agent *runPorts

	// validators are the aifx providers `next --validate` can name; nil
	// means the real ones (systemValidatorFactories).
	validators validatorFactories
}

// runGitBinary runs git with no stdin and stderr, as the TypeScript
// checks run it. ok is false when git exits with an error; err is set
// when it cannot start or ctx ends first.
func runGitBinary(ctx context.Context, git string, args []string, dir string) (string, bool, error) {
	cmd := exec.CommandContext(ctx, git, args...) //nolint:gosec // G204: the real git binary with git's own arguments
	cmd.Dir = dir

	var stdout bytes.Buffer

	cmd.Stdout = &stdout

	err := cmd.Run()
	if ctxErr := ctx.Err(); ctxErr != nil {
		return "", false, fmt.Errorf("git did not answer: %w", ctxErr)
	}

	var exitErr *exec.ExitError
	if errors.As(err, &exitErr) {
		return "", false, nil
	}

	if err != nil {
		return "", false, fmt.Errorf("start %s: %w", git, err)
	}

	return stdout.String(), true, nil
}

// command is a noskills command as help and completions list it; dispatch
// runs it.
type command struct {
	name  string
	short string
}

func commands() []command {
	return []command{
		{"init", "Initialize noskills in project"},
		{"status", "Show current state"},
		{"spec", "Manage specs (new, list)"},
		{"validate", "Read-only completeness check for a spec (CI-friendly)"},
		{"ledger", "Read-only decision ledger + maturity summary for a spec"},
		{"next", "Get next instruction for agent"},
		{"approve", "Approve phase transition"},
		{"block", "Mark spec as blocked"},
		{"reset", "Reset current spec state"},
		{"done", "Mark spec execution as complete"},
		{"free", "Show idle mode info (noskills starts permissive by default)"},
		{"cancel", "Cancel current spec"},
		{"wontfix", "Mark spec as won't fix (requires reason)"},
		{"reopen", "Reopen a completed spec for revision"},
		{"concern", "Manage concerns (add, remove, list)"},
		{"run", "Autonomous execution loop (Ralph loop)"},
		{"watch", "Live dashboard for monitoring agent progress"},
		{"web", "Start web interface (browser dashboard)"},
		{"sync", "Regenerate tool-specific files (redirects to init)"},
		{"learn", "Manage cross-session learnings (list, remove)"},
		{"diagrams", "Diagram registry and staleness checks (scan, list, check, verify)"},
		{"purge", "Remove all noskills content (specs, rules, concerns, hooks)"},
		{"rule", "Manage rules (add, list, promote)"},
		{"config", "Manage configuration (set-user, get-user, clear-user)"},
		{"pack", "Manage packs (list, install, uninstall, inspect, search)"},
		{"session", "Manage sessions for multi-instance support"},
		{"manager", "Multi-spec TUI with tab management"},
		{"mgr", "Alias for manager"},
	}
}

func newApp(e *env) *clifx.App {
	subcommands := make([]*clifx.Command, 0, 2+len(commands()))
	subcommands = append(subcommands,
		&clifx.Command{ //nolint:exhaustruct
			Name:    "invoke-hook",
			Short:   "Internal hook handlers (called by agents)",
			Long:    "Runs one agent hook: pre-tool-use, stop, post-file-write, post-bash, session-start, post-ask-user-question, or git-exec <git arguments>. The hooks read the tool's JSON on stdin.",
			Args:    "<event> [arguments]",
			RawArgs: true,
			Run:     func(c *clifx.Context) error { return invokeHook(c, e) },
		},
		&clifx.Command{ //nolint:exhaustruct
			Name:  "version",
			Short: "Print the noskills version",
			Run: func(c *clifx.Context) error {
				return c.Output(map[string]string{"version": e.version, "runtime": "go"}, func(w io.Writer) error {
					_, err := fmt.Fprintln(w, "noskills", e.version)

					return err
				})
			},
		},
	)

	for _, listed := range commands() {
		name := listed.name
		subcommands = append(subcommands, &clifx.Command{ //nolint:exhaustruct
			Name:    name,
			Short:   listed.short,
			RawArgs: true,
			Run: func(c *clifx.Context) error {
				code, _ := dispatch(c.Context, e, append([]string{name}, c.Args...))

				return exitWith(code)
			},
		})
	}

	return &clifx.App{
		Name:    "noskills",
		Version: e.version,
		Stdin:   e.stdin,
		Stdout:  e.stdout,
		Stderr:  e.stderr,
		Root: &clifx.Command{ //nolint:exhaustruct
			Long:        "noskills is a state-machine orchestrator for AI agents.",
			Subcommands: subcommands,
		},
	}
}

// exitWith turns an exit code into what a clifx Run returns.
func exitWith(code int) error {
	if code == clifx.ExitOK {
		return nil
	}

	return &clifx.ExitError{Err: nil, Code: code}
}

// run runs one invocation: a noskills command through dispatch; help,
// --version, the native commands and any unknown word through clifx, which
// prints help or the error.
func run(ctx context.Context, e *env, args []string) int {
	if len(args) > 0 {
		if code, ok := dispatch(ctx, e, args); ok {
			return code
		}
	}

	return newApp(e).Run(ctx, args)
}

// dispatch runs the command args[0] names and returns its exit code, or
// reports false when args[0] is not one of them.
func dispatch(ctx context.Context, e *env, args []string) (int, bool) {
	name, rest := args[0], args[1:]

	switch {
	case slices.Contains(lifecycleCommands(), name):
		return runLifecycle(ctx, e, args), true
	case slices.Contains(stateCommands(), name):
		return runStateCommand(ctx, e, args), true
	case slices.Contains(sessionCommands(), name):
		return runSessionCommand(ctx, e, args), true
	case name == "run":
		return runAgentLoop(ctx, e, rest), true
	case name == "web":
		return runWeb(ctx, e, rest), true
	case name == "watch":
		return runWatch(ctx, e, rest), true
	case name == "manager" || name == "mgr":
		return runManager(ctx, e, rest), true
	default:
		return clifx.ExitOK, false
	}
}
