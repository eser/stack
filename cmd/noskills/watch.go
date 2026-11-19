// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"io"
	"math"
	"os"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/noskillsfx"
)

// `noskills watch` (commands/watch.ts): a read-only live dashboard of the
// project's state files, for a second terminal while an agent works. It
// draws an ANSI box by default, one JSON line per change with -o json and a
// markdown block per change with -o markdown, and exits once every spec is
// COMPLETED.

const (
	// watchPollInterval is how often the loop looks at state.json.
	watchPollInterval = time.Second
	// watchSettleDelay lets a burst of writes finish before a render.
	watchSettleDelay = 200 * time.Millisecond
	// watchBoxWidth is the inner width of the dashboard box.
	watchBoxWidth = 54
	// watchDiscoveryQuestions is the number of discovery questions.
	watchDiscoveryQuestions = 6
	// watchDefaultMaxIterations is maxIterationsBeforeRestart's default.
	watchDefaultMaxIterations = 15
	// watchFormatANSI is the dashboard, the format without -o.
	watchFormatANSI = "ansi"
)

// The dashboard writes raw SGR codes, each closed by a full reset, as
// commands/watch.ts does; the renderer styles of ansi.go close differently.
const (
	watchClear  = "\x1b[2J\x1b[H"
	watchBold   = "\x1b[1m"
	watchDim    = "\x1b[2m"
	watchReset  = "\x1b[0m"
	watchGreen  = "\x1b[32m"
	watchYellow = "\x1b[33m"
	watchRed    = "\x1b[31m"
	watchCyan   = "\x1b[36m"
)

// watchSpec is one per-spec state file as the dashboard lists it.
type watchSpec struct {
	name  string
	phase string
}

// watchSnapshot is everything the dashboard shows, read from the project's
// files (WatchSnapshot in commands/watch.ts). A has* field is false where
// the TypeScript value is null.
type watchSnapshot struct {
	spec    string
	hasSpec bool
	phase   string
	// iteration is a JavaScript number in the state file.
	iteration float64

	activeTaskID    string
	activeTaskTitle string
	hasActiveTask   bool

	totalTasks         int
	completedTaskCount int

	lastProgress    string
	hasLastProgress bool

	modifiedFiles []string

	// debtItems are the texts of execution.debt's items; hasDebt is false
	// when execution.debt is null.
	debtItems []string
	hasDebt   bool

	concerns      []string
	maxIterations float64

	awaitingStatusReport bool
	// verificationPassed is execution.lastVerification.passed: true, false
	// or nil for null.
	verificationPassed any

	decisionsCount    int
	discoveryAnswered int
	discoveryTotal    int
	trackedFiles      []string

	// timeSinceUpdate is the whole seconds since lastCalledAt, NaN when
	// that does not parse as a date; hasTimeSinceUpdate is false when it
	// is null.
	timeSinceUpdate    float64
	hasTimeSinceUpdate bool

	allSpecs []watchSpec
}

// watchTiming is how long the loop waits between polls and for writes to
// settle, and how it waits; tests replace wait with one they step.
type watchTiming struct {
	poll   time.Duration
	settle time.Duration
	// wait blocks for d or until ctx ends, and reports whether d passed.
	wait func(ctx context.Context, d time.Duration) bool
}

// runWatch is `noskills watch`; args are the arguments after "watch".
func runWatch(ctx context.Context, e *env, args []string) int {
	return watchLoop(ctx, e, args, watchTiming{poll: watchPollInterval, settle: watchSettleDelay, wait: watchWait})
}

// watchWait sleeps for d unless ctx ends first.
func watchWait(ctx context.Context, d time.Duration) bool {
	timer := time.NewTimer(d)
	defer timer.Stop()

	select {
	case <-ctx.Done():
		return false
	case <-timer.C:
		return true
	}
}

// watchFormat is the output format: the dashboard unless -o or --output
// names one, which then parses as the other commands parse it.
func watchFormat(args []string) string {
	for _, arg := range args {
		if arg == "-o" || strings.HasPrefix(arg, "--output") {
			return outputFormat(args)
		}
	}

	return watchFormatANSI
}

// watchLoop renders once, then polls state.json and renders again after
// it changes, until every spec is COMPLETED (exit 0) or ctx ends (exit
// 130, as Ctrl+C ends the TypeScript command).
func watchLoop(ctx context.Context, e *env, args []string, timing watchTiming) int {
	l := &lifecycleRun{e: e, args: append([]string{"watch"}, args...), warned: map[string]bool{}} //nolint:exhaustruct // mu's zero value
	root := l.projectRoot()
	format := watchFormat(args)

	if !noskillsfx.IsHookInitialized(root) {
		_, _ = io.WriteString(e.stdout, "noskills not initialized.\n")

		return clifx.ExitFailure
	}

	w := &watcher{l: l, root: root, format: format, lastRender: ""}

	done, err := w.render()
	if err != nil {
		_, _ = io.WriteString(e.stderr, "noskills: "+err.Error()+"\n")

		return clifx.ExitFailure
	}

	if done {
		return clifx.ExitOK
	}

	statePath := noskillsfx.NewPaths(root).StateFile
	lastMtime := int64(0)

	for {
		if !timing.wait(ctx, timing.poll) {
			return exitInterrupted
		}

		info, err := os.Stat(statePath)
		if err != nil {
			continue // not readable yet: keep polling
		}

		mtime := info.ModTime().UnixMilli()
		if mtime <= lastMtime {
			continue
		}

		lastMtime = mtime

		if !timing.wait(ctx, timing.settle) {
			return exitInterrupted
		}

		// A render that fails is skipped, as the TypeScript loop catches it.
		if done, err := w.render(); err == nil && done {
			return clifx.ExitOK
		}
	}
}

// watcher renders snapshots to the CLI's stdout.
type watcher struct {
	l      *lifecycleRun
	root   string
	format string
	// lastRender is the last dashboard drawn, which is not drawn again.
	lastRender string
}

// render writes the current snapshot and reports whether every spec is
// COMPLETED.
func (w *watcher) render() (bool, error) {
	out := w.l.e.stdout

	now := w.l.e.now()

	snap, err := buildWatchSnapshot(w.l, w.root, now)
	if err != nil {
		return false, err
	}

	switch w.format {
	case noskillsfx.OutputJSON:
		_, _ = io.WriteString(out, renderWatchJSONLine(&snap, now)+"\n")
	case noskillsfx.OutputMarkdown:
		// The markdown renderer reads only the phase of a snapshot.
		text, err := noskillsfx.FormatOutput(noskillsfx.JSObjectOf("phase", snap.phase), noskillsfx.OutputMarkdown)
		if err != nil {
			return false, err //nolint:wrapcheck // the renderer's message
		}

		_, _ = io.WriteString(out, text+"\n---\n")
	default:
		if text := renderWatchTerminal(&snap); text != w.lastRender {
			_, _ = io.WriteString(out, watchClear+text+"\n")
			w.lastRender = text
		}
	}

	if len(snap.allSpecs) == 0 {
		return snap.phase == noskillsfx.PhaseCompleted, nil
	}

	return !slices.ContainsFunc(snap.allSpecs, func(s watchSpec) bool { return s.phase != noskillsfx.PhaseCompleted }), nil
}

// buildWatchSnapshot is buildSnapshot: state.json, the manifest, the hook's
// tracked files, the active spec's tasks and every per-spec state file,
// with the time since the last call measured at now.
func buildWatchSnapshot(l *lifecycleRun, root string, now time.Time) (watchSnapshot, error) {
	// readState moves a legacy layout into place before it reads.
	if _, err := noskillsfx.MigrateLegacyLayout(root, func(text string) { _, _ = io.WriteString(l.e.stderr, text+"\n") }); err != nil {
		return watchSnapshot{}, err //nolint:wrapcheck,exhaustruct // the message is the TypeScript one
	}

	state := noskillsfx.ReadHookState(root, l.warn)
	manifest := noskillsfx.ReadHookManifest(root)
	execution, _ := watchObject(state, "execution")
	discovery, _ := watchObject(state, "discovery")

	snap := watchSnapshot{ //nolint:exhaustruct // the task and debt fields are filled below
		phase:                noskillsfx.StringField(state, "phase"),
		iteration:            watchNumber(execution, "iteration"),
		modifiedFiles:        watchStrings(execution, "modifiedFiles"),
		concerns:             manifest.Concerns,
		maxIterations:        watchDefaultMaxIterations,
		awaitingStatusReport: watchBool(execution, "awaitingStatusReport"),
		decisionsCount:       len(watchArray(state, "decisions")),
		discoveryAnswered:    len(watchArray(discovery, "answers")),
		discoveryTotal:       watchDiscoveryQuestions,
		trackedFiles:         noskillsfx.ReadTrackedFiles(root),
	}

	if manifest.HasMaxIterations {
		snap.maxIterations = manifest.MaxIterations
	}

	if spec, ok := watchString(state, "spec"); ok {
		snap.spec, snap.hasSpec = spec, true
		fillWatchTasks(&snap, root, spec, watchArray(execution, "completedTasks"))
	}

	snap.lastProgress, snap.hasLastProgress = watchString(execution, "lastProgress")

	if debt, ok := watchObject(execution, "debt"); ok {
		snap.hasDebt = true

		for _, item := range watchArray(debt, "items") {
			text, _ := noskillsfx.FieldOf(item, "text")
			s, _ := text.(string)
			snap.debtItems = append(snap.debtItems, s)
		}
	}

	if verification, ok := watchObject(execution, "lastVerification"); ok {
		if passed, present := verification.Get("passed"); present {
			snap.verificationPassed = passed
		}
	}

	lastCalledAt, present := state.Get("lastCalledAt")
	snap.timeSinceUpdate, snap.hasTimeSinceUpdate = secondsSince(lastCalledAt, present, now)

	for _, entry := range noskillsfx.ListSpecStateObjects(root, l.warn) {
		snap.allSpecs = append(snap.allSpecs, watchSpec{name: entry.Name, phase: noskillsfx.StringField(entry.State, "phase")})
	}

	return snap, nil
}

// fillWatchTasks reads the active spec's tasks from its spec.md: how many
// there are, how many the state completed and the first one it did not.
func fillWatchTasks(snap *watchSnapshot, root, spec string, completed []any) {
	parsed := noskillsfx.ReadParsedSpec(root, spec)
	if parsed == nil {
		return
	}

	snap.totalTasks = len(parsed.Tasks)
	snap.completedTaskCount = len(completed)

	for _, task := range parsed.Tasks {
		if !slices.Contains(completed, any(task.ID)) {
			snap.activeTaskID, snap.activeTaskTitle, snap.hasActiveTask = task.ID, task.Title, true

			return
		}
	}
}

// secondsSince is Math.floor((Date.now() - new Date(value).getTime()) /
// 1000): ok is false for null, and the result is NaN for a value that is
// not a date.
func secondsSince(value any, present bool, now time.Time) (float64, bool) {
	if present && value == nil {
		return 0, false
	}

	at := math.NaN()

	switch v := value.(type) {
	case string:
		if t, ok := parseWatchDate(v); ok {
			at = float64(t.UnixMilli())
		}
	case float64:
		at = v
	}

	return math.Floor((float64(now.UnixMilli()) - at) / 1000), true
}

// parseWatchDate reads the dates the CLI writes (toISOString).
func parseWatchDate(text string) (time.Time, bool) {
	for _, layout := range []string{time.RFC3339Nano, "2006-01-02"} {
		if t, err := time.Parse(layout, text); err == nil {
			return t, true
		}
	}

	return time.Time{}, false
}

// watchObject is a field holding an object; ok is false for null, a
// missing field or any other value.
func watchObject(o *noskillsfx.JSObject, key string) (*noskillsfx.JSObject, bool) {
	value, _ := noskillsfx.FieldOf(o, key)
	object, ok := value.(*noskillsfx.JSObject)

	return object, ok && object != nil
}

func watchArray(o *noskillsfx.JSObject, key string) []any {
	value, _ := noskillsfx.FieldOf(o, key)
	items, _ := value.([]any)

	return items
}

func watchString(o *noskillsfx.JSObject, key string) (string, bool) {
	value, _ := noskillsfx.FieldOf(o, key)
	s, ok := value.(string)

	return s, ok
}

func watchNumber(o *noskillsfx.JSObject, key string) float64 {
	value, _ := noskillsfx.FieldOf(o, key)
	n, _ := value.(float64)

	return n
}

func watchBool(o *noskillsfx.JSObject, key string) bool {
	value, _ := noskillsfx.FieldOf(o, key)

	return value == true
}

// watchStrings is a field's string items; any other item is skipped.
func watchStrings(o *noskillsfx.JSObject, key string) []string {
	var out []string

	for _, item := range watchArray(o, key) {
		if s, ok := item.(string); ok {
			out = append(out, s)
		}
	}

	return out
}

// filesChanged are the hook's tracked files, or the state's modified files
// when the hook logged none.
func (s *watchSnapshot) filesChanged() []string {
	if len(s.trackedFiles) > 0 {
		return s.trackedFiles
	}

	return s.modifiedFiles
}

// =============================================================================
// Terminal renderer (ANSI)
// =============================================================================

func watchPhaseColor(phase string) string {
	switch phase {
	case noskillsfx.PhaseCompleted:
		return watchGreen
	case noskillsfx.PhaseBlocked:
		return watchRed
	case noskillsfx.PhaseExecuting:
		return watchCyan
	default:
		return watchYellow
	}
}

// watchRound is Math.round: halves round toward positive infinity.
func watchRound(x float64) int {
	return int(math.Floor(x + 0.5))
}

func watchProgressBar(current, total, width int) string {
	if total == 0 {
		return strings.Repeat("░", width)
	}

	ratio := math.Min(float64(current)/float64(total), 1)
	filled := watchRound(ratio * float64(width))

	return strings.Repeat("█", filled) + strings.Repeat("░", width-filled)
}

func watchPercent(current, total int) int {
	if total == 0 {
		return 0
	}

	return watchRound(float64(current) / float64(total) * 100)
}

func watchFormatTime(seconds float64, known bool) string {
	switch {
	case !known:
		return "never"
	case seconds < 60:
		return noskillsfx.DisplayValue(seconds) + "s ago"
	case seconds < 3600:
		return noskillsfx.DisplayValue(math.Floor(seconds/60)) + "m ago"
	default:
		// NaN lands here, as in the TypeScript formatTime: "NaNh ago".
		return watchNumberText(math.Floor(seconds/3600)) + "h ago"
	}
}

// watchNumberText is a number as a template literal prints it, NaN included.
func watchNumberText(n float64) string {
	if math.IsNaN(n) {
		return "NaN"
	}

	return noskillsfx.DisplayValue(n)
}

// watchStripANSI drops the SGR codes the dashboard writes, to measure the
// visible text.
func watchStripANSI(s string) string {
	var b strings.Builder

	for {
		start := strings.Index(s, "\x1b[")
		if start < 0 {
			b.WriteString(s)

			return b.String()
		}

		end := start + 2
		for end < len(s) && (s[end] >= '0' && s[end] <= '9' || s[end] == ';') {
			end++
		}

		if end < len(s) && s[end] == 'm' {
			b.WriteString(s[:start])
			s = s[end+1:]

			continue
		}

		b.WriteString(s[:start+1])
		s = s[start+1:]
	}
}

// watchPadCell pads text to w visible columns.
func watchPadCell(text string, w int) string {
	return text + strings.Repeat(" ", max(0, w-noskillsfx.JSLength(watchStripANSI(text))))
}

// watchBox collects the dashboard's lines.
type watchBox struct {
	lines []string
}

func (b *watchBox) row(content string) {
	b.lines = append(b.lines, watchDim+"│"+watchReset+"  "+watchPadCell(content, watchBoxWidth-2)+watchDim+"│"+watchReset)
}

func (b *watchBox) blank() {
	b.lines = append(b.lines, watchDim+"│"+strings.Repeat(" ", watchBoxWidth)+"│"+watchReset)
}

// renderWatchTerminal is renderTerminal: the dashboard box.
func renderWatchTerminal(snap *watchSnapshot) string {
	const w = watchBoxWidth

	border := strings.Repeat("─", w)
	b := &watchBox{lines: nil}

	b.lines = append(b.lines, watchDim+"╭"+border+"╮"+watchReset)
	b.row(watchBold + "noskills watch" + watchReset)
	b.blank()

	b.row(watchBold + "Specs:" + watchReset)
	renderWatchSpecs(b, snap)
	b.blank()

	renderWatchDetail(b, snap)
	b.blank()

	if len(snap.concerns) > 0 {
		b.row("Concerns: " + noskillsfx.JSSlice(strings.Join(snap.concerns, ", "), 0, w-14))
	}

	iteration := noskillsfx.DisplayValue(snap.iteration)

	contextLine := watchGreen + "ok" + watchReset + " (" + iteration + "/" + noskillsfx.DisplayValue(snap.maxIterations) + ")"
	if snap.iteration >= snap.maxIterations {
		contextLine = watchRed + "RESTART RECOMMENDED" + watchReset
	}

	b.row("Context: " + contextLine)

	b.lines = append(b.lines,
		watchDim+"╰"+border+"╯"+watchReset,
		"  "+watchDim+"watching .eser/.state/progresses/ ... ctrl+c to stop"+watchReset,
	)

	return strings.Join(b.lines, "\n")
}

// renderWatchSpecs is the per-spec summary rows. The progress bar of an
// executing spec is the active spec's, as in the TypeScript dashboard.
func renderWatchSpecs(b *watchBox, snap *watchSnapshot) {
	switch {
	case len(snap.allSpecs) > 0:
		for _, s := range snap.allSpecs {
			name := noskillsfx.JSPadEnd(noskillsfx.JSSlice(s.name, 0, 18), 18)
			phase := noskillsfx.JSPadEnd(watchPhaseColor(s.phase)+s.phase+watchReset, noskillsfx.JSLength(s.phase)+10)

			switch s.phase {
			case noskillsfx.PhaseExecuting, noskillsfx.PhaseBlocked:
				bar := watchProgressBar(snap.completedTaskCount, snap.totalTasks, 10)
				b.row("  " + name + " " + phase + " " + bar + " " + strconv.Itoa(snap.completedTaskCount) + "/" +
					strconv.Itoa(snap.totalTasks) + " (" + strconv.Itoa(watchPercent(snap.completedTaskCount, snap.totalTasks)) + "%)")
			case noskillsfx.PhaseCompleted:
				b.row("  " + name + " " + phase + " done")
			default:
				b.row("  " + name + " " + phase)
			}
		}
	case snap.hasSpec:
		b.row("  " + snap.spec + "  " + watchPhaseColor(snap.phase) + snap.phase + watchReset)
	default:
		b.row("  " + watchDim + "No specs yet" + watchReset)
	}
}

// renderWatchDetail is the block for the active spec's phase.
func renderWatchDetail(b *watchBox, snap *watchSnapshot) {
	switch snap.phase {
	case noskillsfx.PhaseDiscovery, noskillsfx.PhaseDiscoveryRefinement:
		b.row("Phase: " + watchPhaseColor(snap.phase) + snap.phase + watchReset + "  Discovery: " +
			strconv.Itoa(snap.discoveryAnswered) + "/" + strconv.Itoa(snap.discoveryTotal) + " questions answered")
	case noskillsfx.PhaseSpecProposal:
		b.row("Phase: " + watchYellow + snap.phase + watchReset + "  " + watchYellow + "Awaiting approval" + watchReset)
	case noskillsfx.PhaseSpecApproved:
		b.row("Phase: " + watchYellow + snap.phase + watchReset + "  " + watchGreen + "Ready to start" + watchReset)
	case noskillsfx.PhaseExecuting, noskillsfx.PhaseBlocked:
		renderWatchExecution(b, snap)
	case noskillsfx.PhaseCompleted:
		b.row(watchGreen + "Complete!" + watchReset + " " + noskillsfx.DisplayValue(snap.iteration) + " iterations, " +
			strconv.Itoa(snap.decisionsCount) + " decisions")
	case noskillsfx.PhaseIdle:
		b.row(watchDim + "No active spec — work freely" + watchReset)
	}
}

// renderWatchExecution is the detail block of an EXECUTING or BLOCKED spec.
func renderWatchExecution(b *watchBox, snap *watchSnapshot) {
	const w = watchBoxWidth

	if snap.hasSpec {
		b.row(watchBold + snap.spec + watchReset + " (iteration " + noskillsfx.DisplayValue(snap.iteration) + "):")
	}

	if snap.hasActiveTask {
		task := snap.activeTaskID + " (" + snap.activeTaskTitle + ")"
		b.row("  Active task: " + watchCyan + noskillsfx.JSSlice(task, 0, w-18) + watchReset)
	}

	bar := watchProgressBar(snap.completedTaskCount, snap.totalTasks, 12)
	b.row("  Progress: " + watchGreen + bar + " " + strconv.Itoa(snap.completedTaskCount) + "/" + strconv.Itoa(snap.totalTasks) +
		" tasks (" + strconv.Itoa(watchPercent(snap.completedTaskCount, snap.totalTasks)) + "%)" + watchReset)
	b.row("  Iteration: " + noskillsfx.DisplayValue(snap.iteration))
	b.row("  Last update: " + watchFormatTime(snap.timeSinceUpdate, snap.hasTimeSinceUpdate))

	if snap.hasLastProgress {
		b.row("  " + watchDim + noskillsfx.JSSlice(snap.lastProgress, 0, w-4) + watchReset)
	}

	if snap.phase == noskillsfx.PhaseBlocked {
		reason := "unknown"
		if snap.hasLastProgress {
			reason = snap.lastProgress
		}

		if rest, found := strings.CutPrefix(reason, "BLOCKED:"); found {
			reason = strings.TrimLeftFunc(rest, watchIsSpace)
		}

		b.row("  " + watchRed + "BLOCKED: " + noskillsfx.JSSlice(reason, 0, w-14) + watchReset)
		b.row("  " + watchYellow + "Human input needed" + watchReset)
	}

	if snap.awaitingStatusReport {
		b.row("  " + watchYellow + "Status report pending" + watchReset)
	}

	if snap.verificationPassed == false {
		b.row("  " + watchRed + "Verification failed" + watchReset)
	}

	b.blank()

	if snap.hasDebt && len(snap.debtItems) > 0 {
		b.row("  Debt: " + strconv.Itoa(len(snap.debtItems)) + " item(s)")

		for _, text := range snap.debtItems[:min(3, len(snap.debtItems))] {
			b.row("   └─ " + noskillsfx.JSSlice(text, 0, w-10))
		}

		if len(snap.debtItems) > 3 {
			b.row("   └─ ... and " + strconv.Itoa(len(snap.debtItems)-3) + " more")
		}
	}

	if files := snap.filesChanged(); len(files) > 0 {
		b.row("  Files changed: " + strconv.Itoa(len(files)))

		for _, f := range files[:min(5, len(files))] {
			if n := noskillsfx.JSLength(f); n > w-10 {
				f = "..." + noskillsfx.JSSlice(f, n-(w-13), n)
			}

			b.row("   └─ " + f)
		}

		if len(files) > 5 {
			b.row("   └─ ... and " + strconv.Itoa(len(files)-5) + " more")
		}
	}
}

// watchIsSpace is the \s of a JavaScript regular expression.
func watchIsSpace(r rune) bool {
	switch r {
	case 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x20, 0xa0, 0x1680, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff:
		return true
	}

	return r >= 0x2000 && r <= 0x200a
}

// =============================================================================
// JSON line renderer
// =============================================================================

// renderWatchJSONLine is renderJsonLine: one compact JSON object per
// render, stamped with now.
func renderWatchJSONLine(snap *watchSnapshot, now time.Time) string {
	var spec, activeTask, progress, timeSinceUpdate any

	if snap.hasSpec {
		spec = snap.spec
	}

	if snap.hasActiveTask {
		activeTask = snap.activeTaskID
	}

	if snap.hasLastProgress {
		progress = snap.lastProgress
	}

	if snap.hasTimeSinceUpdate {
		timeSinceUpdate = snap.timeSinceUpdate
	}

	files := make([]any, 0, len(snap.filesChanged()))
	for _, f := range snap.filesChanged() {
		files = append(files, f)
	}

	line := noskillsfx.JSObjectOf(
		"ts", noskillsfx.ISOTime(now),
		"phase", snap.phase,
		"spec", spec,
		"iteration", snap.iteration,
		"activeTask", activeTask,
		"tasks", noskillsfx.JSObjectOf("completed", snap.completedTaskCount, "total", snap.totalTasks),
		"progress", progress,
		"debt", len(snap.debtItems),
		"filesChanged", files,
		"timeSinceUpdate", timeSinceUpdate,
		"verificationPassed", snap.verificationPassed,
	)

	text, _ := line.MarshalJSON()

	return string(text)
}
