// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/muxfx"
	"github.com/eser/stack/pkg/ajan/noskillsfx"
	shelltui "github.com/eser/stack/pkg/ajan/shellfx/tui"
)

// `noskills manager` (alias `mgr`, commands/manager.ts): the multi-spec
// TUI on muxfx. muxfx owns the tabs, panes, pseudo-terminals, rendering
// and the input loop; this command keeps the noskills glue: the spec list
// sidebar and the monitor strip (drawn as decorations), the session each
// tab is bound to (NOSKILLS_SESSION), spec navigation, and a watch on the
// dashboard events that refreshes the spec list. Each tab runs Claude Code.
//
// The command ends when the last tab closes, on ctrl+q, or when ctx ends
// (exit 130); the terminal is restored and the sessions of the open tabs
// are deleted on the way out.

const (
	// managerSidebarCols is the width of the spec list.
	managerSidebarCols = 30
	// managerMonitorRows is the height of the monitor strip.
	managerMonitorRows = 8
	// managerWatchInterval is how often the dashboard events log is read,
	// DEFAULT_WATCH_INTERVAL_MS of dashboard/events.ts.
	managerWatchInterval = 500 * time.Millisecond
	// managerDisposeTimeout bounds the teardown of the pane processes.
	managerDisposeTimeout = 10 * time.Second
	// managerStatusText replaces the mode hints in the status bar.
	managerStatusText = " noskills | ctrl+e specs · ctrl+t new tab · ctrl+1-9 switch · ctrl+w hide · ctrl+q quit"
	// managerFallbackAgent is run when no Claude Code binary is on PATH, so
	// the pane says why it did not start.
	managerFallbackAgent = "claude"
)

// managerAgentCandidates are the Claude Code binaries, tried in order on
// PATH, as the @eserstack/agents claude-code adapter does.
func managerAgentCandidates() []string {
	return []string{"claude", "claude-code"}
}

// managerPorts are what the TUI reaches besides env: the terminal it draws
// on, and the pane backend.
type managerPorts struct {
	input  io.Reader
	output io.Writer
	// terminalSize is the terminal's size in cells.
	terminalSize func() muxfx.Viewport
	// setRaw switches the terminal in and out of raw mode.
	setRaw func(enable bool) error
	// newHost replaces the pseudo-terminal backend; nil means real PTYs.
	newHost func(cb muxfx.PtyHostCallbacks) muxfx.PtyHost
	// watchTicks starts the clock the dashboard watch polls on and returns
	// its channel and what stops it.
	watchTicks func() (<-chan time.Time, func())
}

// systemManagerPorts are the ports of the real process: the CLI's own
// streams, raw mode through env.rawInput, the size of the process's
// terminal and a ticker.
func systemManagerPorts(e *env) *managerPorts {
	return &managerPorts{
		input:        e.stdin,
		output:       e.stdout,
		terminalSize: systemTerminalSize,
		setRaw:       rawModeSwitch(e.rawInput),
		newHost:      nil,
		watchTicks: func() (<-chan time.Time, func()) {
			ticker := time.NewTicker(managerWatchInterval)

			return ticker.C, ticker.Stop
		},
	}
}

// systemTerminalSize is the size of the process's terminal, or 80x24 when
// stdout is not one.
func systemTerminalSize() muxfx.Viewport {
	size, err := shelltui.GetTerminalSize()
	if err != nil {
		return muxfx.Viewport{Cols: 80, Rows: 24}
	}

	return muxfx.Viewport{Cols: size.Cols, Rows: size.Rows}
}

// rawModeSwitch turns env.rawInput, which enters raw mode and returns what
// restores it, into the on and off switch the frontend calls from its Run.
func rawModeSwitch(rawInput func() (restore func())) func(enable bool) error {
	var (
		mu      sync.Mutex
		restore func()
	)

	return func(enable bool) error {
		mu.Lock()
		defer mu.Unlock()

		if enable {
			if rawInput != nil && restore == nil {
				restore = rawInput()
			}

			return nil
		}

		if restore != nil {
			restore()
			restore = nil
		}

		return nil
	}
}

// runManager is `noskills manager [--dry-run]` and `noskills mgr`.
func runManager(ctx context.Context, e *env, args []string) int {
	return runManagerWith(ctx, e, args, systemManagerPorts(e))
}

// runManagerWith runs the manager on the given ports.
func runManagerWith(ctx context.Context, e *env, args []string, ports *managerPorts) int {
	l := &lifecycleRun{e: e, args: args, mu: sync.Mutex{}, warned: map[string]bool{}}
	root := l.projectRoot()
	prefix := l.prefixOf(root)

	if !noskillsfx.IsHookInitialized(root) {
		writeln(e.stdout, red("noskills is not initialized."), " Run: ", bold(prefix+" init"))

		return clifx.ExitFailure
	}

	life := l.lifecycleEnv(root)
	// The spec list needs no user identity, so git is not asked for one.
	life.RunGit = nil

	specs := loadManagerSpecs(ctx, life)

	if slices.Contains(args, "--dry-run") {
		writeln(e.stdout, "noskills manager | "+strconv.Itoa(len(specs))+" spec(s) | "+prefix)

		return clifx.ExitOK
	}

	// While the TUI owns the terminal a warning on stderr would tear the
	// frame, so corrupt state files are skipped without one.
	life.Warn = nil
	life.Notice = nil

	m := newManager(e, root, prefix, specs)

	return m.run(ctx, life, ports)
}

// loadManagerSpecs lists the specs as the dashboard orders them: active
// ones first, then the most recently updated.
func loadManagerSpecs(ctx context.Context, life *noskillsfx.LifecycleEnv) []managerSpec {
	state := noskillsfx.GetDashboardState(ctx, life)
	specs := make([]managerSpec, 0, len(state.Specs))

	for _, s := range state.Specs {
		specs = append(specs, managerSpec{name: s.Name, phase: s.Phase})
	}

	return specs
}

// resolveAgent is the Claude Code binary on PATH, or the bare name.
func (m *manager) resolveAgent() string {
	for _, candidate := range managerAgentCandidates() {
		if path, err := m.e.lookPath(candidate); err == nil && path != "" {
			return path
		}
	}

	return managerFallbackAgent
}

// resolveSpawn is buildAgentSpawnResolver: the pane's own command (the
// agent of a tab) or a shell, in the project root, with the session the
// pane carries in NOSKILLS_SESSION and the root in NOSKILLS_PROJECT_ROOT.
// The environment is read per spawn, so a change reaches later panes.
func (m *manager) resolveSpawn(pane *muxfx.Pane, _ muxfx.Geom) muxfx.SpawnSpec {
	command := pane.Command
	if command == "" {
		command = m.e.getenv("SHELL")
	}

	if command == "" {
		command = "/bin/sh"
	}

	cwd := pane.Cwd
	if cwd == "" {
		cwd = m.root
	}

	return muxfx.SpawnSpec{
		Command: command,
		Args:    pane.Args,
		Cwd:     cwd,
		Env: withEnv(m.e.environ(), map[string]string{
			"NOSKILLS_SESSION":      pane.Meta[managerSessionMeta],
			"NOSKILLS_PROJECT_ROOT": m.root,
		}),
	}
}

// withEnv is environ with the given variables set, replacing any earlier
// value.
func withEnv(environ []string, set map[string]string) []string {
	out := make([]string, 0, len(environ)+len(set))

	for _, kv := range environ {
		key, _, _ := strings.Cut(kv, "=")
		if _, replaced := set[key]; !replaced {
			out = append(out, kv)
		}
	}

	keys := make([]string, 0, len(set))
	for key := range set {
		keys = append(keys, key)
	}

	slices.Sort(keys)

	for _, key := range keys {
		out = append(out, key+"="+set[key])
	}

	return out
}

// run builds the server and the frontend, opens a free tab and runs until
// the session ends or ctx does.
func (m *manager) run(ctx context.Context, life *noskillsfx.LifecycleEnv, ports *managerPorts) int {
	chrome := m.chrome()

	server := muxfx.NewServer(&muxfx.ServerOptions{ //nolint:exhaustruct // the other options keep their defaults
		InitialState: muxfx.NewInitialState(ports.terminalSize()),
		ResolveSpawn: m.resolveSpawn,
		Chrome:       &chrome,
		NewHost:      ports.newHost,
	})

	serverSide, frontendSide := muxfx.NewInProcessPair[muxfx.ServerToFrontend, muxfx.FrontendToServer]()
	server.Connect(serverSide)

	frontend := muxfx.NewTuiFrontend(&muxfx.TuiFrontendOptions{ //nolint:exhaustruct // the size poll keeps its default
		Transport: frontendSide,
		Keymap: muxfx.BuildKeymap(muxfx.KeymapTable{
			muxfx.ModeNormal: {"ctrl+q": {{Type: muxfx.ActionQuit}}}, //nolint:exhaustruct // a quit action has no fields
		}),
		Decorate:     m.decorate,
		OnKey:        m.onKey,
		OnMouse:      m.onMouse,
		StatusText:   managerStatusText,
		Input:        ports.input,
		Output:       ports.output,
		TerminalSize: ports.terminalSize,
		SetRaw:       ports.setRaw,
	})

	m.server = server
	m.frontend = frontend

	watchCtx, stopWatch := context.WithCancel(ctx)

	var watch sync.WaitGroup

	ticks, stopTicks := ports.watchTicks()

	watch.Go(func() {
		defer stopTicks()

		m.watchEvents(watchCtx, life, noskillsfx.NewDashboardEventTail(m.root), ticks)
	})

	openErr := m.openFreeTab()

	var runErr error
	if openErr == nil {
		runErr = frontend.Run(ctx)
	}

	stopWatch()
	watch.Wait()
	frontend.Stop()

	// decorate deletes the sessions of tabs that leave the session; the tabs
	// still open on the way out are torn down without that, so sweep them.
	for _, id := range m.allSessions() {
		noskillsfx.DeleteSession(m.root, id)
	}

	disposeCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), managerDisposeTimeout)
	disposeErr := server.Dispose(disposeCtx)

	cancel()

	noskillsfx.GcStaleSessions(m.root, m.e.now())

	if err := errors.Join(openErr, runErr, disposeErr); err != nil {
		_, _ = io.WriteString(m.e.stderr, "noskills: "+err.Error()+"\n")

		return clifx.ExitFailure
	}

	if ctx.Err() != nil {
		return exitInterrupted
	}

	return clifx.ExitOK
}

// watchEvents re-reads the spec list whenever the dashboard events log
// grows, checking on every tick, until ctx ends.
func (m *manager) watchEvents(ctx context.Context, life *noskillsfx.LifecycleEnv, tail *noskillsfx.DashboardEventTail, ticks <-chan time.Time) {
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticks:
		}

		events, err := tail.Poll()
		if err != nil || len(events) == 0 {
			continue // best effort: the next tick tries again
		}

		m.setSpecs(loadManagerSpecs(ctx, life))
		m.frontend.Refresh()
	}
}

// errNoTab is a session whose tab could not be opened.
var errNoTab = errors.New("open a manager tab")

// wrapOpen names the step of opening a tab that failed.
func wrapOpen(err error) error {
	return fmt.Errorf("%w: %w", errNoTab, err)
}
