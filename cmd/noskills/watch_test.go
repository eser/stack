// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"encoding/json"
	"math"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

// The watch tests port commands/watch.test.ts and pin the dashboard to the
// bytes the TypeScript renderTerminal and renderJsonLine print for the same
// snapshots. The loop tests step its waits through channels, so each
// assertion runs at a point where the loop is parked.

func baseWatchSnapshot() watchSnapshot {
	return watchSnapshot{
		spec: "photo-upload", hasSpec: true, phase: "EXECUTING", iteration: 7,
		activeTaskID: "task-4", activeTaskTitle: "Add price suggestion", hasActiveTask: true,
		totalTasks: 5, completedTaskCount: 3,
		lastProgress: "task-3 complete, tests passing", hasLastProgress: true,
		modifiedFiles: []string{"src/api/v1/listings/price.ts", "src/lib/comps-engine.ts"},
		debtItems:     []string{"API docs not yet written"}, hasDebt: true,
		concerns: []string{"open-source", "beautiful-product"}, maxIterations: 15,
		awaitingStatusReport: false, verificationPassed: true,
		decisionsCount: 2, discoveryAnswered: 6, discoveryTotal: 6,
		trackedFiles:    []string{"src/api/v1/listings/price.ts"},
		timeSinceUpdate: 12, hasTimeSinceUpdate: true,
		allSpecs: []watchSpec{{name: "photo-upload", phase: "EXECUTING"}, {name: "login-flow", phase: "COMPLETED"}},
	}
}

func withSnapshot(change func(s *watchSnapshot)) watchSnapshot {
	snap := baseWatchSnapshot()
	change(&snap)

	return snap
}

func TestWatchRenderTerminalMatchesTypeScript(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name string
		snap watchSnapshot
		want []string
	}{
		{"executing", baseWatchSnapshot(), goldenExecuting()},
		{"blocked", withSnapshot(func(s *watchSnapshot) {
			s.phase = "BLOCKED"
			s.lastProgress = "BLOCKED:   need API key decision"
			s.awaitingStatusReport = true
			s.verificationPassed = false
			s.debtItems = nil

			for _, n := range []string{"1", "2", "3", "4"} {
				s.debtItems = append(s.debtItems, "debt item number "+n+" with a long tail that will be cut somewhere")
			}

			s.trackedFiles = nil
			s.modifiedFiles = []string{"src/very/long/path/that/goes/on/and/on/and/on/file-name.ts", "a", "b", "c", "d", "e", "f"}
			s.iteration = 16
			s.timeSinceUpdate = 4000
		}), goldenBlocked()},
		{"discovery without spec states", withSnapshot(func(s *watchSnapshot) {
			s.phase = "DISCOVERY"
			s.discoveryAnswered = 3
			s.allSpecs = nil
			s.hasTimeSinceUpdate = false
		}), goldenDiscovery()},
		{"idle", withSnapshot(func(s *watchSnapshot) {
			s.phase = "IDLE"
			s.spec, s.hasSpec = "", false
			s.allSpecs = nil
			s.concerns = nil
		}), goldenIdle()},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			got := strings.Split(renderWatchTerminal(&tc.snap), "\n")
			if len(got) != len(tc.want) {
				t.Fatalf("renderWatchTerminal has %d lines, want %d:\n%s", len(got), len(tc.want), strings.Join(got, "\n"))
			}

			for i := range got {
				if got[i] != tc.want[i] {
					t.Errorf("line %d:\n got %q\nwant %q", i, got[i], tc.want[i])
				}
			}
		})
	}
}

func TestWatchRenderTerminal(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name    string
		snap    watchSnapshot
		has     []string
		hasNone []string
	}{
		{"spec, phase and iteration", baseWatchSnapshot(), []string{"photo-upload", "EXECUTING", "Iteration: 7"}, nil},
		{"debt", baseWatchSnapshot(), []string{"Debt: 1", "API docs not yet written"}, nil},
		{"files and concerns", baseWatchSnapshot(), []string{"Files changed", "open-source"}, nil},
		{"task progress", baseWatchSnapshot(), []string{"3/5 tasks", "60%"}, nil},
		{"active task", baseWatchSnapshot(), []string{"Active task", "task-4", "Add price suggestion"}, nil},
		{"no active task", withSnapshot(func(s *watchSnapshot) { s.hasActiveTask = false }), nil, []string{"Active task"}},
		{"context under the threshold", baseWatchSnapshot(), []string{"7/15"}, []string{"RESTART RECOMMENDED"}},
		{"context over the threshold", withSnapshot(func(s *watchSnapshot) { s.iteration = 16 }), []string{"RESTART RECOMMENDED"}, nil},
		{"discovery", withSnapshot(func(s *watchSnapshot) { s.phase, s.discoveryAnswered = "DISCOVERY", 3 }), []string{"3/6 questions"}, nil},
		{"spec proposal", withSnapshot(func(s *watchSnapshot) { s.phase = "SPEC_PROPOSAL" }), []string{"Awaiting approval"}, nil},
		{"spec approved", withSnapshot(func(s *watchSnapshot) { s.phase = "SPEC_APPROVED" }), []string{"Ready to start"}, nil},
		{"blocked", withSnapshot(func(s *watchSnapshot) {
			s.phase, s.lastProgress = "BLOCKED", "BLOCKED: need API key decision"
		}), []string{"BLOCKED: need API key decision", "Human input needed"}, nil},
		{"blocked without progress", withSnapshot(func(s *watchSnapshot) {
			s.phase, s.hasLastProgress = "BLOCKED", false
		}), []string{"BLOCKED: unknown"}, nil},
		{"completed", withSnapshot(func(s *watchSnapshot) { s.phase = "COMPLETED" }), []string{"Complete! 7 iterations, 2 decisions"}, nil},
		{"status report pending", withSnapshot(func(s *watchSnapshot) { s.awaitingStatusReport = true }), []string{"Status report pending"}, nil},
		{"verification failed", withSnapshot(func(s *watchSnapshot) { s.verificationPassed = false }), []string{"Verification failed"}, nil},
		{"verification not run", withSnapshot(func(s *watchSnapshot) { s.verificationPassed = nil }), nil, []string{"Verification failed"}},
		{"last update never", withSnapshot(func(s *watchSnapshot) { s.hasTimeSinceUpdate = false }), []string{"Last update: never"}, nil},
		{"last update minutes", withSnapshot(func(s *watchSnapshot) { s.timeSinceUpdate = 150 }), []string{"Last update: 2m ago"}, nil},
		{"last update not a date", withSnapshot(func(s *watchSnapshot) { s.timeSinceUpdate = math.NaN() }), []string{"Last update: NaNh ago"}, nil},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			output := watchStripANSI(renderWatchTerminal(&tc.snap))

			for _, want := range tc.has {
				if !strings.Contains(output, want) {
					t.Errorf("dashboard lacks %q:\n%s", want, output)
				}
			}

			for _, unwanted := range tc.hasNone {
				if strings.Contains(output, unwanted) {
					t.Errorf("dashboard has %q:\n%s", unwanted, output)
				}
			}
		})
	}
}

func TestWatchJSONLine(t *testing.T) {
	t.Parallel()

	now := time.Date(2026, 10, 25, 12, 0, 0, 0, time.UTC)

	t.Run("matches the TypeScript line", func(t *testing.T) {
		t.Parallel()

		snap := baseWatchSnapshot()
		want := `{"ts":"2026-10-25T12:00:00.000Z","phase":"EXECUTING","spec":"photo-upload","iteration":7,` +
			`"activeTask":"task-4","tasks":{"completed":3,"total":5},"progress":"task-3 complete, tests passing",` +
			`"debt":1,"filesChanged":["src/api/v1/listings/price.ts"],"timeSinceUpdate":12,"verificationPassed":true}`

		if got := renderWatchJSONLine(&snap, now); got != want {
			t.Errorf("renderWatchJSONLine =\n%s\nwant\n%s", got, want)
		}
	})

	cases := []struct {
		name  string
		snap  watchSnapshot
		check func(t *testing.T, line map[string]any)
	}{
		{"no debt counts zero", withSnapshot(func(s *watchSnapshot) { s.debtItems, s.hasDebt = nil, false }), func(t *testing.T, line map[string]any) {
			t.Helper()

			if line["debt"] != 0.0 {
				t.Errorf("debt = %v, want 0", line["debt"])
			}
		}},
		{"modified files without tracked files", withSnapshot(func(s *watchSnapshot) { s.trackedFiles = nil }), func(t *testing.T, line map[string]any) {
			t.Helper()

			if files, _ := line["filesChanged"].([]any); len(files) != 2 {
				t.Errorf("filesChanged = %v, want the 2 modified files", line["filesChanged"])
			}
		}},
		{"nulls", withSnapshot(func(s *watchSnapshot) {
			s.hasSpec, s.hasActiveTask, s.hasLastProgress, s.hasTimeSinceUpdate, s.verificationPassed = false, false, false, false, nil
		}), func(t *testing.T, line map[string]any) {
			t.Helper()

			for _, key := range []string{"spec", "activeTask", "progress", "timeSinceUpdate", "verificationPassed"} {
				if value, ok := line[key]; !ok || value != nil {
					t.Errorf("%s = %v (present %v), want null", key, value, ok)
				}
			}
		}},
		{"a time that is not a date is null", withSnapshot(func(s *watchSnapshot) { s.timeSinceUpdate = math.NaN() }), func(t *testing.T, line map[string]any) {
			t.Helper()

			if value, ok := line["timeSinceUpdate"]; !ok || value != nil {
				t.Errorf("timeSinceUpdate = %v, want null", value)
			}
		}},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			var line map[string]any
			if err := json.Unmarshal([]byte(renderWatchJSONLine(&tc.snap, now)), &line); err != nil {
				t.Fatalf("renderWatchJSONLine is not JSON: %v", err)
			}

			tc.check(t, line)
		})
	}
}

// watchProject writes an initialized project with one executing spec of
// three tasks, one of them completed.
func watchProject(t *testing.T) string {
	t.Helper()

	root := t.TempDir()
	writeFile(t, filepath.Join(root, ".eser", "manifest.yml"), "noskills:\n  concerns:\n    - open-source\n  maxIterationsBeforeRestart: 10\n")
	writeFile(t, filepath.Join(root, ".eser", "specs", "photo-upload", "spec.md"),
		"# Spec: photo-upload\n\n## Tasks\n\n- [x] task-1: Upload form\n- [ ] task-2: Resize images\n- [ ] task-3: Store files\n")
	writeWatchState(t, root, "EXECUTING", time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC))
	writeFile(t, filepath.Join(root, ".eser", ".state", "progresses", "files-changed.jsonl"),
		`{"file":"src/upload.ts"}`+"\n"+`{"file":"src/upload.ts"}`+"\nnot json\n"+`{"file":"src/resize.ts"}`+"\n")

	return root
}

// writeWatchState writes state.json and the spec's own state file in phase,
// with state.json modified at mtime.
func writeWatchState(t *testing.T, root, phase string, mtime time.Time) {
	t.Helper()

	state := `{"phase":"` + phase + `","spec":"photo-upload","lastCalledAt":"2026-10-25T11:58:30.000Z",` +
		`"execution":{"iteration":4,"lastProgress":"task-1 done","modifiedFiles":["src/other.ts"],` +
		`"lastVerification":{"passed":false},"awaitingStatusReport":true,` +
		`"debt":{"items":[{"id":"debt-1","text":"Write docs"}],"fromIteration":3},"completedTasks":["task-1"]},` +
		`"decisions":[{"id":"d1"}],"discovery":{"answers":[]}}`
	progresses := filepath.Join(root, ".eser", ".state", "progresses")
	statePath := filepath.Join(progresses, "state.json")

	writeFile(t, statePath, state)
	writeFile(t, filepath.Join(progresses, "specs", "photo-upload.json"), state)

	if err := os.Chtimes(statePath, mtime, mtime); err != nil {
		t.Fatal(err)
	}
}

func TestWatchBuildSnapshot(t *testing.T) {
	t.Parallel()

	root := watchProject(t)
	te := newTestEnv(t, root)
	l := &lifecycleRun{e: te.env, args: []string{"watch"}, warned: map[string]bool{}} //nolint:exhaustruct // mu's zero value

	snap, err := buildWatchSnapshot(l, root, te.now())
	if err != nil {
		t.Fatalf("buildWatchSnapshot: %v", err)
	}

	checks := []struct {
		name      string
		got, want any
	}{
		{"spec", snap.spec, "photo-upload"},
		{"phase", snap.phase, "EXECUTING"},
		{"iteration", snap.iteration, 4.0},
		{"active task", snap.activeTaskID + " " + snap.activeTaskTitle, "task-2 Resize images"},
		{"tasks", [2]int{snap.completedTaskCount, snap.totalTasks}, [2]int{1, 3}},
		{"tracked files", strings.Join(snap.trackedFiles, ","), "src/upload.ts,src/resize.ts"},
		{"modified files", strings.Join(snap.modifiedFiles, ","), "src/other.ts"},
		{"debt", strings.Join(snap.debtItems, ","), "Write docs"},
		{"concerns", strings.Join(snap.concerns, ","), "open-source"},
		{"max iterations", snap.maxIterations, 10.0},
		{"awaiting status report", snap.awaitingStatusReport, true},
		{"verification passed", snap.verificationPassed, false},
		{"decisions", snap.decisionsCount, 1},
		{"discovery", [2]int{snap.discoveryAnswered, snap.discoveryTotal}, [2]int{0, 6}},
		{"seconds since the last call", snap.timeSinceUpdate, 90.0},
		{"spec states", snap.allSpecs, []watchSpec{{name: "photo-upload", phase: "EXECUTING"}}},
	}

	for _, c := range checks {
		if !reflect.DeepEqual(c.got, c.want) {
			t.Errorf("%s = %v, want %v", c.name, c.got, c.want)
		}
	}
}

// stepper is a wait the test steps: each wait hands its duration to the
// test and blocks until the test releases it or ctx ends.
type stepper struct {
	waits   chan time.Duration
	release chan struct{}
}

func newStepper() *stepper {
	return &stepper{waits: make(chan time.Duration), release: make(chan struct{})}
}

func (s *stepper) wait(ctx context.Context, d time.Duration) bool {
	select {
	case s.waits <- d:
	case <-ctx.Done():
		return false
	}

	select {
	case <-s.release:
		return true
	case <-ctx.Done():
		return false
	}
}

// watchRun is a watch loop running on a stepper.
type watchRun struct {
	te   *testEnv
	step *stepper
	done chan int
}

func startWatch(ctx context.Context, t *testing.T, root string, args ...string) *watchRun {
	t.Helper()

	r := &watchRun{te: newTestEnv(t, root), step: newStepper(), done: make(chan int, 1)}
	timing := watchTiming{poll: watchPollInterval, settle: watchSettleDelay, wait: r.step.wait}

	go func() { r.done <- watchLoop(ctx, r.te.env, args, timing) }()

	return r
}

// next waits until the loop parks in its next wait and returns how long it
// asked to wait.
func (r *watchRun) next(t *testing.T) time.Duration {
	t.Helper()

	select {
	case d := <-r.step.waits:
		return d
	case code := <-r.done:
		t.Fatalf("watch ended with %d before its next wait; stdout:\n%s", code, r.te.stdout.String())

		return 0
	}
}

// expect releases the loop's current wait and checks the one it parks in
// next.
func (r *watchRun) expect(t *testing.T, want time.Duration) {
	t.Helper()

	r.step.release <- struct{}{}

	if got := r.next(t); got != want {
		t.Fatalf("watch waits %v, want %v", got, want)
	}
}

// finish releases the loop's current wait and returns its exit code.
func (r *watchRun) finish(t *testing.T) int {
	t.Helper()

	r.step.release <- struct{}{}

	select {
	case code := <-r.done:
		return code
	case d := <-r.step.waits:
		t.Fatalf("watch waits %v again instead of ending; stdout:\n%s", d, r.te.stdout.String())

		return 0
	}
}

func TestWatchLoopRedrawsOnChangeAndEndsWhenAllComplete(t *testing.T) {
	t.Parallel()

	root := watchProject(t)
	r := startWatch(t.Context(), t, root)

	if got := r.next(t); got != watchPollInterval {
		t.Fatalf("first wait = %v, want the poll interval", got)
	}

	if frames := strings.Count(r.te.stdout.String(), watchClear); frames != 1 {
		t.Fatalf("frames after the first render = %d, want 1", frames)
	}

	// The first poll sees state.json newer than nothing and renders after
	// the settle delay; the dashboard did not change, so nothing is drawn.
	r.expect(t, watchSettleDelay)
	r.expect(t, watchPollInterval)
	// An unchanged state.json is not read again.
	r.expect(t, watchPollInterval)

	if frames := strings.Count(r.te.stdout.String(), watchClear); frames != 1 {
		t.Fatalf("frames before a change = %d, want 1", frames)
	}

	writeWatchState(t, root, "COMPLETED", time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC))
	r.expect(t, watchSettleDelay)

	if code := r.finish(t); code != 0 {
		t.Fatalf("exit code = %d, want 0", code)
	}

	frames := strings.Split(r.te.stdout.String(), watchClear)
	if len(frames) != 3 {
		t.Fatalf("frames = %d, want 2:\n%s", len(frames)-1, r.te.stdout.String())
	}

	first, last := watchStripANSI(frames[1]), watchStripANSI(frames[2])

	for _, want := range []string{"photo-upload", "Active task: task-2 (Resize images)", "1/3 tasks (33%)", "Last update: 1m ago", "Files changed: 2", "(4/10)"} {
		if !strings.Contains(first, want) {
			t.Errorf("first frame lacks %q:\n%s", want, first)
		}
	}

	if !strings.Contains(last, "Complete! 4 iterations, 1 decisions") {
		t.Errorf("last frame lacks the completion line:\n%s", last)
	}
}

func TestWatchLoopFormats(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name  string
		args  []string
		check func(t *testing.T, stdout string)
	}{
		{"json lines", []string{"-o", "json"}, func(t *testing.T, stdout string) {
			t.Helper()

			lines := strings.Split(strings.TrimSuffix(stdout, "\n"), "\n")
			if len(lines) != 2 {
				t.Fatalf("lines = %d, want one per render (2):\n%s", len(lines), stdout)
			}

			for _, line := range lines {
				if !strings.HasPrefix(line, `{"ts":"2026-10-25T12:00:00.000Z","phase":"EXECUTING","spec":"photo-upload"`) {
					t.Errorf("line = %s", line)
				}
			}
		}},
		{"markdown", []string{"--output=markdown"}, func(t *testing.T, stdout string) {
			t.Helper()

			want := strings.Repeat("# noskills — EXECUTING\n\n---\n", 2)
			if stdout != want {
				t.Errorf("stdout = %q, want %q", stdout, want)
			}
		}},
		{"text is the dashboard", []string{"-o", "text"}, func(t *testing.T, stdout string) {
			t.Helper()

			if frames := strings.Count(stdout, watchClear); frames != 1 {
				t.Errorf("frames = %d, want 1:\n%s", frames, stdout)
			}
		}},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			ctx, cancel := context.WithCancel(t.Context())
			defer cancel()

			r := startWatch(ctx, t, watchProject(t), tc.args...)

			r.next(t)
			r.expect(t, watchSettleDelay)
			r.expect(t, watchPollInterval)
			cancel()

			if code := <-r.done; code != exitInterrupted {
				t.Fatalf("exit code = %d, want %d", code, exitInterrupted)
			}

			tc.check(t, r.te.stdout.String())
		})
	}
}

func TestWatchLoopEndsOnCancel(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name   string
		settle bool
	}{
		{"while polling", false},
		{"while settling", true},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			ctx, cancel := context.WithCancel(t.Context())
			defer cancel()

			r := startWatch(ctx, t, watchProject(t))
			r.next(t)

			if tc.settle {
				r.expect(t, watchSettleDelay)
			}

			cancel()

			if code := <-r.done; code != exitInterrupted {
				t.Fatalf("exit code = %d, want %d", code, exitInterrupted)
			}
		})
	}
}

func TestWatchEndsAtOnceWhenAllComplete(t *testing.T) {
	t.Parallel()

	root := watchProject(t)
	writeWatchState(t, root, "COMPLETED", time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC))

	te := newTestEnv(t, root)
	timing := watchTiming{poll: watchPollInterval, settle: watchSettleDelay, wait: func(context.Context, time.Duration) bool {
		t.Error("watch waited although every spec is completed")

		return false
	}}

	if code := watchLoop(t.Context(), te.env, nil, timing); code != 0 {
		t.Fatalf("exit code = %d, want 0", code)
	}

	if !strings.Contains(te.stdout.String(), "Complete!") {
		t.Errorf("stdout lacks the completed dashboard:\n%s", te.stdout.String())
	}
}

func TestWatchNotInitialized(t *testing.T) {
	t.Parallel()

	te := newTestEnv(t, t.TempDir())

	if code := runWatch(t.Context(), te.env, nil); code != 1 {
		t.Fatalf("exit code = %d, want 1", code)
	}

	if got := te.stdout.String(); got != "noskills not initialized.\n" {
		t.Errorf("stdout = %q", got)
	}
}

func goldenExecuting() []string {
	return []string{
		"\x1b[2m╭──────────────────────────────────────────────────────╮\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[1mnoskills watch\x1b[0m                                      \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[1mSpecs:\x1b[0m                                              \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    photo-upload       \x1b[36mEXECUTING\x1b[0m  ██████░░░░ 3/5 (60%)\x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    login-flow         \x1b[32mCOMPLETED\x1b[0m  done                \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[1mphoto-upload\x1b[0m (iteration 7):                         \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    Active task: \x1b[36mtask-4 (Add price suggestion)\x1b[0m        \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    Progress: \x1b[32m███████░░░░░ 3/5 tasks (60%)\x1b[0m            \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    Iteration: 7                                      \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    Last update: 12s ago                              \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    \x1b[2mtask-3 complete, tests passing\x1b[0m                    \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m    Debt: 1 item(s)                                   \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ API docs not yet written                      \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    Files changed: 1                                  \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ src/api/v1/listings/price.ts                  \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  Concerns: open-source, beautiful-product            \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m  Context: \x1b[32mok\x1b[0m (7/15)                                  \x1b[2m│\x1b[0m",
		"\x1b[2m╰──────────────────────────────────────────────────────╯\x1b[0m",
		"  \x1b[2mwatching .eser/.state/progresses/ ... ctrl+c to stop\x1b[0m",
	}
}

func goldenBlocked() []string {
	return []string{
		"\x1b[2m╭──────────────────────────────────────────────────────╮\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[1mnoskills watch\x1b[0m                                      \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[1mSpecs:\x1b[0m                                              \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    photo-upload       \x1b[36mEXECUTING\x1b[0m  ██████░░░░ 3/5 (60%)\x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    login-flow         \x1b[32mCOMPLETED\x1b[0m  done                \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[1mphoto-upload\x1b[0m (iteration 16):                        \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    Active task: \x1b[36mtask-4 (Add price suggestion)\x1b[0m        \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    Progress: \x1b[32m███████░░░░░ 3/5 tasks (60%)\x1b[0m            \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    Iteration: 16                                     \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    Last update: 1h ago                               \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    \x1b[2mBLOCKED:   need API key decision\x1b[0m                  \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    \x1b[31mBLOCKED: need API key decision\x1b[0m                    \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    \x1b[33mHuman input needed\x1b[0m                                \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    \x1b[33mStatus report pending\x1b[0m                             \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    \x1b[31mVerification failed\x1b[0m                               \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m    Debt: 4 item(s)                                   \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ debt item number 1 with a long tail that wil  \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ debt item number 2 with a long tail that wil  \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ debt item number 3 with a long tail that wil  \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ ... and 1 more                                \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    Files changed: 7                                  \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ ...h/that/goes/on/and/on/and/on/file-name.ts  \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ a                                             \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ b                                             \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ c                                             \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ d                                             \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m     └─ ... and 2 more                                \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  Concerns: open-source, beautiful-product            \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m  Context: \x1b[31mRESTART RECOMMENDED\x1b[0m                        \x1b[2m│\x1b[0m",
		"\x1b[2m╰──────────────────────────────────────────────────────╯\x1b[0m",
		"  \x1b[2mwatching .eser/.state/progresses/ ... ctrl+c to stop\x1b[0m",
	}
}

func goldenDiscovery() []string {
	return []string{
		"\x1b[2m╭──────────────────────────────────────────────────────╮\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[1mnoskills watch\x1b[0m                                      \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[1mSpecs:\x1b[0m                                              \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    photo-upload  \x1b[33mDISCOVERY\x1b[0m                           \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  Phase: \x1b[33mDISCOVERY\x1b[0m  Discovery: 3/6 questions answered \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  Concerns: open-source, beautiful-product            \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m  Context: \x1b[32mok\x1b[0m (7/15)                                  \x1b[2m│\x1b[0m",
		"\x1b[2m╰──────────────────────────────────────────────────────╯\x1b[0m",
		"  \x1b[2mwatching .eser/.state/progresses/ ... ctrl+c to stop\x1b[0m",
	}
}

func goldenIdle() []string {
	return []string{
		"\x1b[2m╭──────────────────────────────────────────────────────╮\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[1mnoskills watch\x1b[0m                                      \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[1mSpecs:\x1b[0m                                              \x1b[2m│\x1b[0m",
		"\x1b[2m│\x1b[0m    \x1b[2mNo specs yet\x1b[0m                                      \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  \x1b[2mNo active spec — work freely\x1b[0m                        \x1b[2m│\x1b[0m",
		"\x1b[2m│                                                      │\x1b[0m",
		"\x1b[2m│\x1b[0m  Context: \x1b[32mok\x1b[0m (7/15)                                  \x1b[2m│\x1b[0m",
		"\x1b[2m╰──────────────────────────────────────────────────────╯\x1b[0m",
		"  \x1b[2mwatching .eser/.state/progresses/ ... ctrl+c to stop\x1b[0m",
	}
}
