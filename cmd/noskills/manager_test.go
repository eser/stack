// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/muxfx"
	"github.com/eser/stack/pkg/ajan/noskillsfx"
)

// fakeManagerServer applies actions with the real reducer, so tab ids and
// pane meta are what a server holds, and records them.
type fakeManagerServer struct {
	mu      sync.Mutex
	state   muxfx.State
	actions []muxfx.Action
	chromes []muxfx.Chrome
}

func newFakeManagerServer() *fakeManagerServer {
	return &fakeManagerServer{state: muxfx.NewInitialState(muxfx.Viewport{Cols: 100, Rows: 30})}
}

func (s *fakeManagerServer) Dispatch(action *muxfx.Action) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.actions = append(s.actions, *action)
	s.state = muxfx.Reduce(&s.state, action).State
}

func (s *fakeManagerServer) State() muxfx.State {
	s.mu.Lock()
	defer s.mu.Unlock()

	return s.state
}

func (s *fakeManagerServer) SetChrome(chrome muxfx.Chrome) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.chromes = append(s.chromes, chrome)
}

func (s *fakeManagerServer) actionTypes() []muxfx.ActionType {
	s.mu.Lock()
	defer s.mu.Unlock()

	out := make([]muxfx.ActionType, 0, len(s.actions))
	for _, a := range s.actions {
		out = append(out, a.Type)
	}

	return out
}

// fakeManagerFrontend reports each refresh on a buffered channel.
type fakeManagerFrontend struct{ refreshed chan struct{} }

func (f *fakeManagerFrontend) Refresh() {
	select {
	case f.refreshed <- struct{}{}:
	default:
	}
}

// managerProject is an initialized project with the given spec
// directories, each with a per-spec state file when a phase is given.
func managerProject(t *testing.T, specs map[string]string) string {
	t.Helper()

	root := initializedProject(t, "IDLE")

	for name, phase := range specs {
		if err := os.MkdirAll(filepath.Join(root, ".eser", "specs", name), 0o750); err != nil {
			t.Fatal(err)
		}

		if phase != "" {
			writeFile(t, filepath.Join(root, ".eser", ".state", "progresses", "specs", name+".json"),
				`{"phase":"`+phase+`","spec":"`+name+`","branch":null,"execution":{"iteration":0,"lastProgress":null},"lastCalledAt":null}`)
		}
	}

	return root
}

func sessionIDs(t *testing.T, root string) []string {
	t.Helper()

	entries, err := os.ReadDir(filepath.Join(root, ".eser", ".state", "sessions"))
	if err != nil && !os.IsNotExist(err) {
		t.Fatal(err)
	}

	ids := make([]string, 0, len(entries))

	for _, entry := range entries {
		ids = append(ids, strings.TrimSuffix(entry.Name(), ".json"))
	}

	return ids
}

func readSessionFile(t *testing.T, root, id string) string {
	t.Helper()

	data, err := os.ReadFile(filepath.Join(root, ".eser", ".state", "sessions", id+".json")) //nolint:gosec // G304: the test project
	if err != nil {
		t.Fatal(err)
	}

	return string(data)
}

// newTestManager is a manager on fakes over a project with specs.
func newTestManager(t *testing.T, specs map[string]string) (*manager, *fakeManagerServer, *fakeManagerFrontend, *testEnv) {
	t.Helper()

	root := managerProject(t, specs)
	te := newTestEnv(t, root)
	te.paths["claude"] = "/opt/bin/claude"

	m := newManager(te.env, root, "noskills", loadManagerSpecs(t.Context(), &noskillsfx.LifecycleEnv{Root: root})) //nolint:exhaustruct // the root is all a listing reads
	server := newFakeManagerServer()
	frontend := &fakeManagerFrontend{refreshed: make(chan struct{}, 64)}
	m.server = server
	m.frontend = frontend

	return m, server, frontend, te
}

func ctrl(name string) *muxfx.KeyEvent {
	return &muxfx.KeyEvent{Name: name, Ctrl: true, Raw: []byte{name[0] - 'a' + 1}}
}

func plain(name string) *muxfx.KeyEvent {
	return &muxfx.KeyEvent{Name: name, Raw: []byte(name)}
}

func TestManagerNotInitialized(t *testing.T) {
	t.Parallel()

	te := newTestEnv(t, t.TempDir())

	code := runManager(t.Context(), te.env, nil)

	want := red("noskills is not initialized.") + " Run: " + bold("npx eser@latest noskills init") + ansiReset + "\n"
	if code != clifx.ExitFailure || te.stdout.String() != want {
		t.Errorf("exit %d, stdout %q; want 1 and %q", code, te.stdout, want)
	}
}

func TestManagerDryRun(t *testing.T) {
	t.Parallel()

	root := managerProject(t, map[string]string{"alpha": "EXECUTING", "beta": ""})
	te := newTestEnv(t, root)

	code := runManager(t.Context(), te.env, []string{"--dry-run"})

	if want := "noskills manager | 2 spec(s) | noskills\n"; code != clifx.ExitOK || te.stdout.String() != want {
		t.Errorf("exit %d, stdout %q; want 0 and %q", code, te.stdout, want)
	}

	if ids := sessionIDs(t, root); len(ids) != 0 {
		t.Errorf("a dry run created sessions %v", ids)
	}
}

func TestManagerListsActiveSpecsFirst(t *testing.T) {
	t.Parallel()

	m, _, _, _ := newTestManager(t, map[string]string{"alpha": "COMPLETED", "beta": "EXECUTING"})

	if len(m.specs) != 2 || m.specs[0].name != "beta" || m.specs[1].name != "alpha" {
		t.Errorf("specs %+v; want beta, then alpha", m.specs)
	}
}

func TestManagerOpensASpecTabFromTheSidebar(t *testing.T) {
	t.Parallel()

	m, server, frontend, _ := newTestManager(t, map[string]string{"alpha": "EXECUTING", "beta": "DISCOVERY"})

	steps := []struct {
		key      *muxfx.KeyEvent
		consumed bool
		selected int
		focus    bool
	}{
		{key: plain("a"), consumed: false, selected: 0, focus: false},
		{key: ctrl("e"), consumed: true, selected: 0, focus: true},
		{key: plain("down"), consumed: true, selected: 1, focus: true},
		{key: plain("down"), consumed: true, selected: 1, focus: true},
		{key: plain("up"), consumed: true, selected: 0, focus: true},
		{key: plain("q"), consumed: true, selected: 0, focus: true},
		{key: plain("down"), consumed: true, selected: 1, focus: true},
		{key: plain("enter"), consumed: true, selected: 1, focus: false},
	}

	for i, step := range steps {
		if got := m.onKey(step.key, nil); got != step.consumed {
			t.Errorf("step %d (%s): consumed %v, want %v", i, step.key.Name, got, step.consumed)
		}

		if m.selected != step.selected || m.specFocus != step.focus {
			t.Errorf("step %d (%s): selected %d focus %v, want %d %v", i, step.key.Name, m.selected, m.specFocus, step.selected, step.focus)
		}
	}

	if len(frontend.refreshed) == 0 {
		t.Error("the sidebar was never redrawn")
	}

	if got := server.actionTypes(); !slices.Equal(got, []muxfx.ActionType{muxfx.ActionNewTab}) {
		t.Fatalf("actions %v; want one newTab", got)
	}

	tab := server.actions[0]
	// Active specs are ordered by their state files' times, so read which
	// one the second row holds.
	if tab.Command != "/opt/bin/claude" || tab.Title != m.specs[1].name || tab.Cwd != m.root {
		t.Errorf("newTab %+v", tab)
	}

	session := readSessionFile(t, m.root, tab.Meta[managerSessionMeta])
	if !strings.Contains(session, `"spec": "`+tab.Title+`"`) || !strings.Contains(session, `"mode": "spec"`) ||
		!strings.Contains(session, `"tool": "claude-code"`) || !strings.Contains(session, `"phase": "`) {
		t.Errorf("session file %s", session)
	}

	// The spec has a tab now: opening it again switches to it.
	m.onKey(ctrl("t"), nil)
	m.onKey(ctrl("e"), nil)
	m.onKey(plain("enter"), nil)

	got := server.actionTypes()
	if !slices.Equal(got, []muxfx.ActionType{muxfx.ActionNewTab, muxfx.ActionNewTab, muxfx.ActionGotoTab}) {
		t.Fatalf("actions %v; want newTab, newTab, gotoTab", got)
	}

	if index := server.actions[2].Index; index == nil || *index != 0 {
		t.Errorf("gotoTab %v; want the first tab", index)
	}
}

func TestManagerTabKeys(t *testing.T) {
	t.Parallel()

	m, server, _, te := newTestManager(t, nil)
	delete(te.paths, "claude")
	te.paths["claude-code"] = "/opt/bin/claude-code"

	if !m.onKey(ctrl("t"), nil) {
		t.Fatal("ctrl+t was not consumed")
	}

	free := server.actions[0]
	if free.Command != "/opt/bin/claude-code" || free.Title != "free" {
		t.Errorf("newTab %+v", free)
	}

	if session := readSessionFile(t, m.root, free.Meta[managerSessionMeta]); !strings.Contains(session, `"mode": "free"`) ||
		!strings.Contains(session, `"spec": null`) || !strings.Contains(session, `"phase": null`) {
		t.Errorf("session file %s", session)
	}

	m.onKey(ctrl("w"), nil)
	m.onKey(ctrl("w"), nil)

	if len(server.chromes) != 2 || server.chromes[0].LeftCols != 0 || server.chromes[1].LeftCols != managerSidebarCols ||
		server.chromes[1].TopRows != managerMonitorRows {
		t.Errorf("chromes %+v; want the sidebar hidden, then shown", server.chromes)
	}

	m.onKey(ctrl("3"), nil)

	last := server.actions[len(server.actions)-1]
	if last.Type != muxfx.ActionGotoTab || last.Index == nil || *last.Index != 2 {
		t.Errorf("ctrl+3 dispatched %+v", last)
	}

	m.onKey(ctrl("e"), nil)
	m.onKey(plain("x"), nil)

	if got := server.actionTypes(); got[len(got)-1] != muxfx.ActionCloseFocusedPane || m.specFocus {
		t.Errorf("x in the sidebar: actions %v, focus %v", got, m.specFocus)
	}

	m.onKey(ctrl("e"), nil)
	m.onKey(plain("escape"), nil)

	if m.specFocus {
		t.Error("escape kept the sidebar focused")
	}

	if m.onKey(plain("x"), nil) {
		t.Error("x outside the sidebar was consumed")
	}
}

func TestManagerFallsBackToTheClaudeName(t *testing.T) {
	t.Parallel()

	m, _, _, te := newTestManager(t, nil)
	delete(te.paths, "claude")

	if got := m.resolveAgent(); got != "claude" {
		t.Errorf("agent %q; want claude", got)
	}
}

func TestManagerDeletesTheSessionOfAClosedTab(t *testing.T) {
	t.Parallel()

	m, server, _, _ := newTestManager(t, nil)

	if err := m.openFreeTab(); err != nil {
		t.Fatal(err)
	}

	if err := m.openFreeTab(); err != nil {
		t.Fatal(err)
	}

	first, second := server.actions[0].Meta[managerSessionMeta], server.actions[1].Meta[managerSessionMeta]
	regions := muxfx.ComputeDecorationRegions(muxfx.Viewport{Cols: 100, Rows: 30}, m.chrome())
	scene := muxfx.DeriveScene(new(server.State()), m.chrome())

	out := m.decorate(regions, &scene)
	if !strings.Contains(out, "Session: "+second) {
		t.Errorf("the monitor does not show the active tab's session %s:\n%q", second, out)
	}

	// The active (second) tab closes.
	server.Dispatch(&muxfx.Action{Type: muxfx.ActionCloseFocusedPane})
	scene = muxfx.DeriveScene(new(server.State()), m.chrome())

	out = m.decorate(regions, &scene)
	if !strings.Contains(out, "Session: "+first) {
		t.Errorf("the monitor does not show the remaining tab's session %s:\n%q", first, out)
	}

	if ids := sessionIDs(t, m.root); !slices.Equal(ids, []string{first}) {
		t.Errorf("sessions %v; want only %s", ids, first)
	}

	if got := m.allSessions(); !slices.Equal(got, []string{first}) {
		t.Errorf("bindings %v; want only %s", got, first)
	}
}

func TestManagerKeepsAPendingTab(t *testing.T) {
	t.Parallel()

	m, _, _, _ := newTestManager(t, map[string]string{"alpha": "EXECUTING"})
	// A server that has not applied the newTab yet.
	idle := &fakeManagerServer{state: muxfx.NewInitialState(muxfx.Viewport{Cols: 100, Rows: 30})}
	m.server = &pendingServer{fakeManagerServer: idle}

	if err := m.openSpecTab("alpha"); err != nil {
		t.Fatal(err)
	}

	if err := m.openSpecTab("alpha"); err != nil {
		t.Fatal(err)
	}

	if got := idle.actionTypes(); len(got) != 1 {
		t.Errorf("actions %v; want one newTab, the tab is pending", got)
	}

	scene := muxfx.DeriveScene(new(idle.State()), m.chrome())
	m.decorate(muxfx.ComputeDecorationRegions(scene.Viewport, scene.Chrome), &scene)

	if ids := sessionIDs(t, m.root); len(ids) != 1 {
		t.Errorf("sessions %v; the pending tab's session was deleted", ids)
	}
}

// pendingServer records actions without applying them.
type pendingServer struct{ *fakeManagerServer }

func (s *pendingServer) Dispatch(action *muxfx.Action) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.actions = append(s.actions, *action)
}

func TestManagerMouseOpensTheClickedSpec(t *testing.T) {
	t.Parallel()

	m, server, _, _ := newTestManager(t, map[string]string{"alpha": "EXECUTING", "beta": "EXECUTING", "gamma": "COMPLETED"})
	scene := muxfx.DeriveScene(new(server.State()), m.chrome())
	scene.Viewport = muxfx.Viewport{Cols: 100, Rows: 30}

	cases := []struct {
		name     string
		ev       muxfx.MouseEvent
		consumed bool
		opened   string
	}{
		{name: "a pane", ev: muxfx.MouseEvent{Type: muxfx.MouseDown, X: 40, Y: 12}, consumed: false},
		{name: "a release", ev: muxfx.MouseEvent{Type: muxfx.MouseUp, X: 3, Y: 2}, consumed: false},
		{name: "the border", ev: muxfx.MouseEvent{Type: muxfx.MouseDown, X: 3, Y: 1}, consumed: true},
		{name: "an empty row", ev: muxfx.MouseEvent{Type: muxfx.MouseDown, X: 3, Y: 9}, consumed: true},
		{name: "the second spec", ev: muxfx.MouseEvent{Type: muxfx.MouseDown, X: 3, Y: 3}, consumed: true, opened: m.specs[1].name},
	}

	for _, tc := range cases {
		before := len(server.actionTypes())

		if got := m.onMouse(&tc.ev, &scene); got != tc.consumed {
			t.Errorf("%s: consumed %v, want %v", tc.name, got, tc.consumed)
		}

		opened := ""
		if after := server.actionTypes(); len(after) > before {
			opened = server.actions[before].Title
		}

		if opened != tc.opened {
			t.Errorf("%s: opened %q, want %q", tc.name, opened, tc.opened)
		}
	}

	if m.selected != 1 {
		t.Errorf("selected %d; want the clicked row", m.selected)
	}

	if m.onMouse(&muxfx.MouseEvent{Type: muxfx.MouseDown}, nil) {
		t.Error("a click without a scene was consumed")
	}
}

func TestManagerSpawnEnvironment(t *testing.T) {
	t.Parallel()

	m, _, _, te := newTestManager(t, nil)
	te.environ = func() []string {
		return []string{"KEEP=1", "NOSKILLS_SESSION=stale", "NOSKILLS_PROJECT_ROOT=/elsewhere"}
	}

	agent := m.resolveSpawn(&muxfx.Pane{Command: "/opt/bin/claude", Meta: map[string]string{managerSessionMeta: "abcd1234"}}, muxfx.Geom{})

	want := []string{"KEEP=1", "NOSKILLS_PROJECT_ROOT=" + m.root, "NOSKILLS_SESSION=abcd1234"}
	if agent.Command != "/opt/bin/claude" || agent.Cwd != m.root || !slices.Equal(agent.Env, want) {
		t.Errorf("agent spawn %+v; want env %v", agent, want)
	}

	shell := m.resolveSpawn(&muxfx.Pane{Cwd: "/tmp"}, muxfx.Geom{})
	if shell.Command != "/bin/sh" || shell.Cwd != "/tmp" || !slices.Contains(shell.Env, "NOSKILLS_SESSION=") {
		t.Errorf("shell spawn %+v", shell)
	}

	te.vars["SHELL"] = "/bin/zsh"

	if got := m.resolveSpawn(&muxfx.Pane{}, muxfx.Geom{}).Command; got != "/bin/zsh" {
		t.Errorf("shell %q; want $SHELL", got)
	}
}

func TestManagerRendersTheSpecList(t *testing.T) {
	t.Parallel()

	region := &muxfx.Region{X: 1, Y: 2, Width: 30, Height: 5}
	open := "beta"
	tabs := []*managerTab{{tabID: "tab-1", spec: &open, mode: noskillsfx.SessionModeSpec, sessionID: "s1", phase: nil}}

	specs := []managerSpec{
		{name: "alpha", phase: "EXECUTING"}, {name: "beta", phase: "COMPLETED"},
		{name: "gamma", phase: ""}, {name: "a-very-long-spec-name-that-is-cut", phase: "CUSTOM"},
	}

	out := renderSpecList(specs, tabs, 3, region)

	for _, want := range []string{
		"\x1b[2;1H\u256D Specs \u2500",
		// The list scrolled one row to show the selected last spec.
		"\x1b[3;2H " + green(mgrBullet) + " " + dim("beta") + " " + dim("[DONE]"),
		"\x1b[4;2H   gamma " + dim("["+mgrNoPhase+"]"),
		"\x1b[5;2H" + mgrInverse(" "+mgrSelected+" a-very-long-spec-name-th"+mgrEllipsis+ansiReset),
		"\x1b[3;30H" + dim(mgrTrack),
		"\x1b[5;30H" + mgrThumb,
	} {
		if !strings.Contains(out, want) {
			t.Errorf("missing %q in\n%q", want, out)
		}
	}

	if strings.Contains(out, "alpha") {
		t.Errorf("a row above the scrolled view was drawn:\n%q", out)
	}

	empty := renderSpecList(nil, nil, 0, region)
	if !strings.Contains(empty, "\x1b[3;2H   "+dim("No specs yet")) || strings.Contains(empty, "\x1b[7m") {
		t.Errorf("empty list:\n%q", empty)
	}

	if renderSpecList(specs, nil, 0, &muxfx.Region{X: 1, Y: 2, Width: 1, Height: 1}) != "" {
		t.Error("a box too small to draw was drawn")
	}
}

func TestManagerRendersTheMonitor(t *testing.T) {
	t.Parallel()

	region := &muxfx.Region{X: 31, Y: 2, Width: 70, Height: 8}
	spec, phase := "alpha", "SPEC_PROPOSAL"

	cases := []struct {
		name string
		tab  *managerTab
		want []string
		not  []string
	}{
		{name: "no tab", tab: nil, want: []string{bold("Mode: ") + cyan("IDLE"), dim("No active spec")}, not: []string{"Session:"}},
		{
			name: "a free tab", tab: &managerTab{tabID: "", spec: nil, mode: noskillsfx.SessionModeFree, sessionID: "f1", phase: nil},
			want: []string{"\x1b[3;32H" + bold("Mode: "), "\x1b[6;32H" + dim("Session: f1")},
		},
		{
			name: "a spec tab", tab: &managerTab{tabID: "", spec: &spec, mode: noskillsfx.SessionModeSpec, sessionID: "s1", phase: &phase},
			want: []string{
				"\x1b[2;31H\u256D Monitor \u2500", bold("Spec: ") + "alpha", bold("Phase: ") + "SPEC_PROPOSAL",
				dim("REVIEW") + "\u2192" + bold("\u2726DRAFT\u2726") + "\u2192" + dim("APPROVED"),
			},
			// Seven lines in a box of six: the session line is cut, as in the
			// TypeScript monitor.
			not: []string{"Session:"},
		},
		{
			name: "a spec without a phase", tab: &managerTab{tabID: "", spec: nil, mode: noskillsfx.SessionModeSpec, sessionID: "s2", phase: nil},
			want: []string{bold("Spec: ") + "unknown", bold("Phase: ") + "unknown", "\x1b[6;32HIDLE "},
		},
	}

	for _, tc := range cases {
		out := renderMonitor(tc.tab, region)

		for _, want := range tc.want {
			if !strings.Contains(out, want) {
				t.Errorf("%s: missing %q in\n%q", tc.name, want, out)
			}
		}

		for _, not := range tc.not {
			if strings.Contains(out, not) {
				t.Errorf("%s: %q in\n%q", tc.name, not, out)
			}
		}
	}
}

func TestManagerTruncate(t *testing.T) {
	t.Parallel()

	cases := []struct {
		text  string
		width int
		want  string
	}{
		{text: "short", width: 10, want: "short"},
		{text: "exactly", width: 7, want: "exactly"},
		{text: "toolong", width: 5, want: "tool\u2026" + ansiReset},
		{text: green("colour") + "ful", width: 5, want: "\x1b[32mcolo\u2026" + ansiReset},
		{text: "\u25B8 \u00e7ok uzun", width: 4, want: "\u25B8 \u00e7\u2026" + ansiReset},
	}

	for _, tc := range cases {
		if got := mgrTruncate(tc.text, tc.width); got != tc.want {
			t.Errorf("mgrTruncate(%q, %d) = %q, want %q", tc.text, tc.width, got, tc.want)
		}
	}

	if got := mgrVisibleLength(bold("ab") + "\x1b[2;3Hc\x1b"); got != 4 {
		t.Errorf("visible length %d, want 4", got)
	}
}

func TestManagerAbbreviatesPhases(t *testing.T) {
	t.Parallel()

	for phase, want := range map[string]string{
		"": mgrNoPhase, "DISCOVERY": "DISC", "DISCOVERY_REFINEMENT": "REVW", "SPEC_PROPOSAL": "DRFT",
		"SPEC_APPROVED": "APPR", "EXECUTING": "EXEC", "BLOCKED": "BLKD", "COMPLETED": "DONE", "IDLE": "IDLE",
		"UNINITIALIZED": "UNIN", "NEW": "NEW",
	} {
		if got := abbreviatePhase(phase); got != want {
			t.Errorf("abbreviatePhase(%q) = %q, want %q", phase, got, want)
		}
	}

	if got := phaseBadgeStyle("BLOCKED")("x"); got != red("x") {
		t.Errorf("blocked badge %q", got)
	}

	if got := phaseBadgeStyle("SPEC_APPROVED")("x"); got != yellow("x") {
		t.Errorf("approved badge %q", got)
	}
}

func TestManagerWatchRefreshesTheSpecList(t *testing.T) {
	t.Parallel()

	m, _, frontend, _ := newTestManager(t, map[string]string{"alpha": "EXECUTING"})
	life := &noskillsfx.LifecycleEnv{Root: m.root} //nolint:exhaustruct // the root is all a listing reads
	tail := noskillsfx.NewDashboardEventTail(m.root)
	ticks := make(chan time.Time)
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan struct{})

	m.selected = 5

	go func() {
		defer close(done)

		m.watchEvents(ctx, life, tail, ticks)
	}()

	// No new event: a tick changes nothing. The next send only returns once
	// the loop is back waiting, so the first tick has been handled.
	ticks <- time.Time{}
	ticks <- time.Time{}

	if len(frontend.refreshed) != 0 {
		t.Fatal("a tick without events refreshed the list")
	}

	if err := os.MkdirAll(filepath.Join(m.root, ".eser", "specs", "beta"), 0o750); err != nil {
		t.Fatal(err)
	}

	if err := noskillsfx.AppendDashboardEvent(m.root, noskillsfx.JSObjectOf("type", "spec-created", "spec", "beta")); err != nil {
		t.Fatal(err)
	}

	ticks <- time.Time{}
	<-frontend.refreshed

	m.mu.Lock()
	names := make([]string, 0, len(m.specs))
	for _, s := range m.specs {
		names = append(names, s.name)
	}
	selected := m.selected
	m.mu.Unlock()

	if !slices.Equal(names, []string{"alpha", "beta"}) || selected != 1 {
		t.Errorf("specs %v, selected %d; want alpha and beta, the last one selected", names, selected)
	}

	cancel()
	<-done
}

func TestManagerRawModeSwitch(t *testing.T) {
	t.Parallel()

	var calls []string

	raw := rawModeSwitch(func() func() {
		calls = append(calls, "raw")

		return func() { calls = append(calls, "restore") }
	})

	for _, enable := range []bool{false, true, true, false, false} {
		if err := raw(enable); err != nil {
			t.Fatal(err)
		}
	}

	if !slices.Equal(calls, []string{"raw", "restore"}) {
		t.Errorf("calls %v; want one raw and one restore", calls)
	}

	if err := rawModeSwitch(nil)(true); err != nil {
		t.Error(err)
	}
}

// watchedOutput is a terminal output that tells a test when it has shown
// some text.
type watchedOutput struct {
	mu    sync.Mutex
	text  strings.Builder
	waits []outputWait
}

type outputWait struct {
	text string
	from int
	ch   chan struct{}
}

func (w *watchedOutput) Write(p []byte) (int, error) {
	w.mu.Lock()
	defer w.mu.Unlock()

	w.text.Write(p)
	w.waits = slices.DeleteFunc(w.waits, func(wait outputWait) bool { return w.checkLocked(&wait) })

	return len(p), nil
}

func (w *watchedOutput) checkLocked(wait *outputWait) bool {
	if !strings.Contains(w.text.String()[wait.from:], wait.text) {
		return false
	}

	close(wait.ch)

	return true
}

// shown is closed once the output after from holds text.
func (w *watchedOutput) shown(text string, from int) <-chan struct{} {
	w.mu.Lock()
	defer w.mu.Unlock()

	wait := outputWait{text: text, from: from, ch: make(chan struct{})}
	if !w.checkLocked(&wait) {
		w.waits = append(w.waits, wait)
	}

	return wait.ch
}

func (w *watchedOutput) String() string {
	w.mu.Lock()
	defer w.mu.Unlock()

	return w.text.String()
}

func (w *watchedOutput) len() int {
	w.mu.Lock()
	defer w.mu.Unlock()

	return w.text.Len()
}

// managerRun is the manager running on a pipe for input and a watched
// output, with a shell script on a real pseudo-terminal standing in for
// Claude Code: it prints its session and stays open.
type managerRun struct {
	root   string
	input  *os.File
	output *watchedOutput
	code   chan int

	rawMu sync.Mutex
	raw   []bool
}

func startManager(ctx context.Context, t *testing.T) *managerRun {
	t.Helper()

	root := managerProject(t, map[string]string{"alpha": "EXECUTING"})
	te := newTestEnv(t, root)

	agent := filepath.Join(t.TempDir(), "claude")
	writeFile(t, agent, "#!/bin/sh\necho \"session=$NOSKILLS_SESSION\"\necho agent-ready\nexec /bin/cat\n")

	if err := os.Chmod(agent, 0o700); err != nil { //nolint:gosec // G302: the fake agent must be executable
		t.Fatal(err)
	}

	te.paths["claude"] = agent

	input, inputWriter, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}

	t.Cleanup(func() {
		_ = inputWriter.Close()
		_ = input.Close()
	})

	run := &managerRun{root: root, input: inputWriter, output: &watchedOutput{}, code: make(chan int, 1)}
	ports := &managerPorts{
		input:        input,
		output:       run.output,
		terminalSize: func() muxfx.Viewport { return muxfx.Viewport{Cols: 100, Rows: 30} },
		setRaw: func(enable bool) error {
			run.rawMu.Lock()
			defer run.rawMu.Unlock()

			run.raw = append(run.raw, enable)

			return nil
		},
		newHost: nil,
		// The watch never ticks: its own test drives it.
		watchTicks: func() (<-chan time.Time, func()) { return nil, func() {} },
	}

	go func() { run.code <- runManagerWith(ctx, te.env, nil, ports) }()

	return run
}

func (r *managerRun) press(t *testing.T, keys string) {
	t.Helper()

	if _, err := r.input.WriteString(keys); err != nil {
		t.Fatal(err)
	}
}

// restored checks the terminal left raw mode and the alternate screen.
func (r *managerRun) restored(t *testing.T) {
	t.Helper()

	r.rawMu.Lock()
	raw := slices.Clone(r.raw)
	r.rawMu.Unlock()

	if !slices.Equal(raw, []bool{true, false}) {
		t.Errorf("raw mode %v; want on, then off", raw)
	}

	if out := r.output.String(); !strings.HasSuffix(out, "\x1b[?1049l") && !strings.Contains(out, "\x1b[?1049l") {
		t.Errorf("the alternate screen was not left:\n%q", out)
	}
}

func TestManagerRunsTabsOnPseudoTerminals(t *testing.T) {
	t.Parallel()

	run := startManager(t.Context(), t)

	<-run.output.shown("agent-ready", 0)

	ids := sessionIDs(t, run.root)
	if len(ids) != 1 {
		t.Fatalf("sessions %v; want the free tab's", ids)
	}

	first := ids[0]
	if out := run.output.String(); !strings.Contains(out, "session="+first) ||
		!strings.Contains(out, " Specs ") || !strings.Contains(out, "Session: "+first) || !strings.Contains(out, "ctrl+e specs") {
		t.Fatalf("the first frame lacks the agent's session, the sidebar, the monitor or the status:\n%q", out)
	}

	// ctrl+t opens a second agent tab, which becomes the active one. Its
	// session is written before the tab is dispatched.
	mark := run.output.len()

	run.press(t, "\x14")
	<-run.output.shown(" 2:free ", mark)

	ids = sessionIDs(t, run.root)
	if len(ids) != 2 {
		t.Fatalf("sessions %v; want two", ids)
	}

	// ctrl+e, then x in the sidebar closes the active tab; the monitor then
	// shows the first tab again, and the closed tab's session is gone.
	mark = run.output.len()

	run.press(t, "\x05")
	run.press(t, "x")
	<-run.output.shown("Session: "+first, mark)

	if ids := sessionIDs(t, run.root); !slices.Equal(ids, []string{first}) {
		t.Errorf("sessions %v after the close; want only %s", ids, first)
	}

	// ctrl+q quits.
	run.press(t, "\x11")

	if code := <-run.code; code != clifx.ExitOK {
		t.Errorf("exit %d, want 0", code)
	}

	if ids := sessionIDs(t, run.root); len(ids) != 0 {
		t.Errorf("sessions %v left after quitting", ids)
	}

	run.restored(t)
}

func TestManagerEndsWhenTheContextEnds(t *testing.T) {
	t.Parallel()

	ctx, cancel := context.WithCancel(t.Context())
	run := startManager(ctx, t)

	<-run.output.shown("agent-ready", 0)
	cancel()

	if code := <-run.code; code != exitInterrupted {
		t.Errorf("exit %d, want %d", code, exitInterrupted)
	}

	if ids := sessionIDs(t, run.root); len(ids) != 0 {
		t.Errorf("sessions %v left after the context ended", ids)
	}

	run.restored(t)
}
