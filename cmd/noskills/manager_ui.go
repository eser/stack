// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"sync"

	"github.com/eser/stack/pkg/ajan/muxfx"
	"github.com/eser/stack/pkg/ajan/noskillsfx"
)

// managerSessionMeta is the pane meta key that carries a tab's session id
// to the spawn resolver.
const managerSessionMeta = "sessionId"

// managerSpec is a spec as the sidebar lists it.
type managerSpec struct {
	name  string
	phase string
}

// managerTab is the noskills side of a tab: the session it is bound to.
// tabID is empty until the tab shows up in the server state; bindings are
// matched to tabs by the session id their first pane carries, since a
// newTab dispatched while the server is busy applies later.
type managerTab struct {
	tabID     muxfx.TabID
	spec      *string
	mode      noskillsfx.SessionMode
	sessionID string
	phase     *string
}

// managerServer is the part of the mux server the manager drives.
type managerServer interface {
	Dispatch(action *muxfx.Action)
	State() muxfx.State
	SetChrome(chrome muxfx.Chrome)
}

// managerFrontend is the part of the frontend the manager drives.
type managerFrontend interface {
	Refresh()
}

// manager is the UI state noskills owns. The decorate, key and mouse hooks
// run on the frontend's goroutines and the spec watch on its own, so the
// fields under mu are only touched with it held, and the server and the
// frontend are never called with it held: the server delivers scenes to
// the frontend synchronously, and the frontend draws under its own lock
// while it asks for decorations.
type manager struct {
	e      *env
	root   string
	prefix string

	server   managerServer
	frontend managerFrontend

	mu             sync.Mutex
	specs          []managerSpec
	selected       int
	specFocus      bool
	sidebarVisible bool
	// tabs are the open tabs' bindings, in the order they were opened.
	tabs []*managerTab
}

func newManager(e *env, root, prefix string, specs []managerSpec) *manager {
	return &manager{
		e: e, root: root, prefix: prefix,
		server: nil, frontend: nil,
		mu:    sync.Mutex{},
		specs: specs, selected: 0, specFocus: false, sidebarVisible: true,
		tabs: nil,
	}
}

// chrome is the reserved area: the tab and status bars, the sidebar when
// it is shown, and the monitor strip.
func (m *manager) chrome() muxfx.Chrome {
	m.mu.Lock()
	defer m.mu.Unlock()

	return m.chromeLocked()
}

func (m *manager) chromeLocked() muxfx.Chrome {
	left := 0
	if m.sidebarVisible {
		left = managerSidebarCols
	}

	return muxfx.Chrome{TabBarRows: 1, StatusBarRows: 1, LeftCols: left, RightCols: 0, TopRows: managerMonitorRows, BottomRows: 0}
}

// setSpecs replaces the spec list and keeps the selection on it.
func (m *manager) setSpecs(specs []managerSpec) {
	m.mu.Lock()
	defer m.mu.Unlock()

	m.specs = specs
	if m.selected >= len(specs) {
		m.selected = max(0, len(specs)-1)
	}
}

// allSessions are the session ids of every binding.
func (m *manager) allSessions() []string {
	m.mu.Lock()
	defer m.mu.Unlock()

	ids := make([]string, 0, len(m.tabs))
	for _, tab := range m.tabs {
		ids = append(ids, tab.sessionID)
	}

	return ids
}

// tabSessions maps each tab of state to the session its panes carry.
func tabSessions(state *muxfx.State) map[string]muxfx.TabID {
	out := map[string]muxfx.TabID{}

	for _, tab := range state.Tabs {
		for _, id := range muxfx.CollectLeaves(tab.Root) {
			if session := state.Panes[id].Meta[managerSessionMeta]; session != "" {
				if _, seen := out[session]; !seen {
					out[session] = tab.ID
				}
			}
		}
	}

	return out
}

// syncTabsLocked matches pending bindings to their tabs and drops the
// bindings whose tab is gone, returning their session ids. A pending
// binding is kept: its tab has not been applied yet.
func (m *manager) syncTabsLocked(state *muxfx.State) []string {
	live := map[muxfx.TabID]bool{}
	for _, tab := range state.Tabs {
		live[tab.ID] = true
	}

	sessions := tabSessions(state)

	var closed []string

	kept := m.tabs[:0]

	for _, tab := range m.tabs {
		if tab.tabID == "" {
			tab.tabID = sessions[tab.sessionID]
		}

		if tab.tabID != "" && !live[tab.tabID] {
			closed = append(closed, tab.sessionID)

			continue
		}

		kept = append(kept, tab)
	}

	clear(m.tabs[len(kept):])
	m.tabs = kept

	return closed
}

// decorate draws the spec list into the left band and the monitor into the
// top one. It first reconciles the bindings with the live tabs and deletes
// the sessions of the tabs that closed.
func (m *manager) decorate(regions muxfx.DecorationRegions, scene *muxfx.Scene) string {
	state := m.server.State()

	m.mu.Lock()
	closed := m.syncTabsLocked(&state)
	out := m.renderLocked(regions, scene)
	m.mu.Unlock()

	for _, id := range closed {
		noskillsfx.DeleteSession(m.root, id)
	}

	return out
}

func (m *manager) renderLocked(regions muxfx.DecorationRegions, scene *muxfx.Scene) string {
	out := ""

	if regions.Left != nil {
		out += renderSpecList(m.specs, m.tabs, m.selected, regions.Left)
	}

	if regions.Top != nil {
		var active *managerTab

		if scene != nil && scene.ActiveTab >= 0 && scene.ActiveTab < len(scene.Tabs) {
			activeID := scene.Tabs[scene.ActiveTab].ID
			for _, tab := range m.tabs {
				if tab.tabID == activeID {
					active = tab

					break
				}
			}
		}

		out += renderMonitor(active, regions.Top)
	}

	return out
}

// keyCommand is what a key asks for once the manager's lock is released.
type keyCommand struct {
	consumed  bool
	refresh   bool
	openSpec  string
	openFree  bool
	closePane bool
	chrome    *muxfx.Chrome
	gotoTab   *int
}

// onKey handles spec navigation and tab management before the keymap.
// While the sidebar has focus it takes every key; otherwise ctrl+e, ctrl+t,
// ctrl+w and ctrl+1..9 are its own and the rest reach the agent.
func (m *manager) onKey(key *muxfx.KeyEvent, _ *muxfx.Scene) bool {
	m.mu.Lock()
	cmd := m.keyCommandLocked(key)
	m.mu.Unlock()

	m.perform(&cmd)

	return cmd.consumed
}

func (m *manager) keyCommandLocked(key *muxfx.KeyEvent) keyCommand { //nolint:cyclop // one case per key, as in manager.ts
	var cmd keyCommand

	if m.specFocus {
		cmd.consumed = true
		cmd.refresh = true

		switch key.Name {
		case "up":
			m.selected = max(0, m.selected-1)
		case "down":
			m.selected = min(max(0, len(m.specs)-1), m.selected+1)
		case "enter":
			m.specFocus = false
			if m.selected >= 0 && m.selected < len(m.specs) {
				cmd.openSpec = m.specs[m.selected].name
			}
		case "x":
			m.specFocus = false
			cmd.closePane = true
		case "escape", "tab":
			m.specFocus = false
		default:
			cmd.refresh = false
		}

		return cmd
	}

	if !key.Ctrl {
		return cmd
	}

	switch key.Name {
	case "e":
		m.specFocus = true
		cmd.consumed, cmd.refresh = true, true
	case "t":
		cmd.consumed, cmd.openFree = true, true
	case "w":
		m.sidebarVisible = !m.sidebarVisible
		chrome := m.chromeLocked()
		cmd.consumed, cmd.chrome = true, &chrome
	case "1", "2", "3", "4", "5", "6", "7", "8", "9":
		index := int(key.Name[0] - '1')
		cmd.consumed, cmd.gotoTab = true, &index
	}

	return cmd
}

// perform carries out a key's command. Opening a tab that fails leaves the
// session as it was, as the TypeScript manager ignores the error: nothing
// can be printed while the TUI owns the terminal.
func (m *manager) perform(cmd *keyCommand) {
	if cmd.openSpec != "" {
		_ = m.openSpecTab(cmd.openSpec) //nolint:errcheck // see above
	}

	if cmd.openFree {
		_ = m.openFreeTab() //nolint:errcheck // see above
	}

	if cmd.closePane {
		m.server.Dispatch(&muxfx.Action{Type: muxfx.ActionCloseFocusedPane}) //nolint:exhaustruct // no fields
	}

	if cmd.chrome != nil {
		m.server.SetChrome(*cmd.chrome)
	}

	if cmd.gotoTab != nil {
		m.server.Dispatch(&muxfx.Action{Type: muxfx.ActionGotoTab, Index: cmd.gotoTab}) //nolint:exhaustruct // an index only
	}

	if cmd.refresh {
		m.frontend.Refresh()
	}
}

// onMouse opens the spec clicked in the sidebar; clicks elsewhere reach
// the panes.
func (m *manager) onMouse(ev *muxfx.MouseEvent, scene *muxfx.Scene) bool {
	if scene == nil || ev.Type != muxfx.MouseDown {
		return false
	}

	left := muxfx.ComputeDecorationRegions(scene.Viewport, scene.Chrome).Left
	if left == nil || ev.X >= left.Width {
		return false
	}

	m.mu.Lock()

	// The event is 0-based and the region 1-based: the region's top row is
	// the border, and the first item is the row under it.
	index := ev.Y - left.Y + specListOffset(len(m.specs), m.selected, left.Height-2)

	open := ""

	if ev.Y >= left.Y && ev.Y < left.Y+left.Height-2 && index >= 0 && index < len(m.specs) {
		m.selected = index
		open = m.specs[index].name
	}
	m.mu.Unlock()

	if open != "" {
		_ = m.openSpecTab(open) //nolint:errcheck // as in perform
		m.frontend.Refresh()
	}

	return true
}

// openFreeTab opens a tab bound to a new free session.
func (m *manager) openFreeTab() error {
	binding, err := m.createSession(nil)
	if err != nil {
		return err
	}

	m.openTab(binding)

	return nil
}

// openSpecTab switches to the tab of a spec, or opens one bound to a new
// session of the spec.
func (m *manager) openSpecTab(spec string) error {
	state := m.server.State()

	m.mu.Lock()
	closed := m.syncTabsLocked(&state)

	index, pending := -1, false

	for _, tab := range m.tabs {
		if tab.spec == nil || *tab.spec != spec {
			continue
		}

		if tab.tabID == "" {
			pending = true

			break
		}

		for i, t := range state.Tabs {
			if t.ID == tab.tabID {
				index = i
			}
		}
	}
	m.mu.Unlock()

	for _, id := range closed {
		noskillsfx.DeleteSession(m.root, id)
	}

	switch {
	case index >= 0:
		m.server.Dispatch(&muxfx.Action{Type: muxfx.ActionGotoTab, Index: &index}) //nolint:exhaustruct // an index only

		return nil
	case pending:
		// The spec's tab is being opened; a second one would duplicate it.
		return nil
	}

	binding, err := m.createSession(&spec)
	if err != nil {
		return err
	}

	m.openTab(binding)

	return nil
}

// createSession writes a session for a tab: free when spec is nil, else
// bound to the spec at its current phase (none when its state cannot be
// resolved).
func (m *manager) createSession(spec *string) (*managerTab, error) {
	id, err := noskillsfx.GenerateSessionID()
	if err != nil {
		return nil, wrapOpen(err)
	}

	mode := noskillsfx.SessionModeFree

	var phase *string

	if spec != nil {
		mode = noskillsfx.SessionModeSpec

		if state, err := noskillsfx.ResolveState(m.root, *spec, m.prefix, nil); err == nil {
			resolved := noskillsfx.StringField(state, "phase")
			phase = &resolved
		}
	}

	now := noskillsfx.ISOTime(m.e.now())

	err = noskillsfx.CreateSession(m.root, &noskillsfx.Session{
		ID: id, Spec: spec, Mode: mode, Phase: phase,
		// No owning process: the agent in the tab is not known here.
		Pid: 0, StartedAt: now, LastActiveAt: now,
		Tool: noskillsfx.CodingToolClaudeCode, ProjectRoot: "",
	})
	if err != nil {
		return nil, wrapOpen(err)
	}

	return &managerTab{tabID: "", spec: spec, mode: mode, sessionID: id, phase: phase}, nil
}

// openTab records a binding and opens its tab running the agent.
func (m *manager) openTab(binding *managerTab) {
	title := "free"
	if binding.spec != nil {
		title = *binding.spec
	}

	m.mu.Lock()
	m.tabs = append(m.tabs, binding)
	m.mu.Unlock()

	m.server.Dispatch(&muxfx.Action{ //nolint:exhaustruct // a new tab's fields only
		Type:    muxfx.ActionNewTab,
		Command: m.resolveAgent(),
		Cwd:     m.root,
		Title:   title,
		Meta:    map[string]string{managerSessionMeta: binding.sessionID},
	})
}
