// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"math"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/eser/stack/pkg/ajan/muxfx"
	"github.com/eser/stack/pkg/ajan/noskillsfx"
)

// The manager's decorations: the spec list (manager/spec-list.ts) and the
// monitor strip (manager/monitor.ts), drawn with the box, truncation and
// scrollbar primitives of @eserstack/shell/tui. Widths count code points,
// as the TypeScript string lengths do for these characters.

const (
	mgrNoPhase  = "—"
	mgrBullet   = "●"
	mgrSelected = "▸"
	mgrEllipsis = "…"
	mgrThumb    = "█"
	mgrTrack    = "│"
)

// mgrBorder is the rounded border style.
type mgrBorder struct{ tl, tr, bl, br, h, v string }

func mgrRounded() mgrBorder {
	return mgrBorder{tl: "╭", tr: "╮", bl: "╰", br: "╯", h: "─", v: "│"}
}

func mgrMoveTo(row, col int) string {
	return "\x1b[" + strconv.Itoa(row) + ";" + strconv.Itoa(col) + "H"
}

func mgrInverse(text string) string {
	return "\x1b[7m" + text + "\x1b[27m"
}

// mgrVisibleLength is the length of text without its escape sequences:
// ESC [, digits and semicolons, and a final letter, as the tui ANSI_REGEX
// matches them.
func mgrVisibleLength(text string) int {
	count := 0

	for i := 0; i < len(text); {
		if end := mgrCSIEnd(text, i); end > i {
			i = end

			continue
		}

		_, size := utf8.DecodeRuneInString(text[i:])
		count++
		i += size
	}

	return count
}

// mgrCSIEnd is the index after a CSI sequence starting at i, or i when none
// starts there.
func mgrCSIEnd(text string, i int) int {
	if i+1 >= len(text) || text[i] != 0x1b || text[i+1] != '[' {
		return i
	}

	for j := i + 2; j < len(text); j++ {
		c := text[j]

		switch {
		case c >= '0' && c <= '9', c == ';':
		case c >= 'a' && c <= 'z', c >= 'A' && c <= 'Z':
			return j + 1
		default:
			return i
		}
	}

	return i
}

// mgrTruncate cuts text to width visible characters, keeping the escape
// sequences before the cut, and ends a cut line with an ellipsis and a
// reset.
func mgrTruncate(text string, width int) string {
	if mgrVisibleLength(text) <= width {
		return text
	}

	visible, i := 0, 0

	for i < len(text) && visible < width-1 {
		if text[i] == 0x1b {
			if end := strings.IndexByte(text[i:], 'm'); end >= 0 {
				i += end + 1

				continue
			}
		}

		_, size := utf8.DecodeRuneInString(text[i:])
		visible++
		i += size
	}

	return text[:i] + mgrEllipsis + ansiReset
}

// mgrDrawBox draws an empty rounded box with a title in its top border.
func mgrDrawBox(region *muxfx.Region, title string) string {
	if region.Width < 2 || region.Height < 2 {
		return ""
	}

	b := mgrRounded()
	inner := region.Width - 2
	label := " " + title + " "

	var out strings.Builder

	out.WriteString(mgrMoveTo(region.Y, region.X) + b.tl + label +
		strings.Repeat(b.h, max(0, inner-utf8.RuneCountInString(label))) + b.tr)

	for r := 1; r < region.Height-1; r++ {
		out.WriteString(mgrMoveTo(region.Y+r, region.X) + b.v + ansiReset + strings.Repeat(" ", inner) + b.v)
	}

	out.WriteString(mgrMoveTo(region.Y+region.Height-1, region.X) + b.bl + strings.Repeat(b.h, inner) + b.br)

	return out.String()
}

// mgrFillBox draws a box and fills it with lines, cut and padded to fit.
func mgrFillBox(region *muxfx.Region, title string, lines []string) string {
	out := mgrDrawBox(region, title)
	if out == "" {
		return ""
	}

	inner := region.Width - 2

	var content strings.Builder

	for i := range region.Height - 2 {
		line := ""
		if i < len(lines) {
			line = lines[i]
		}

		cut := mgrTruncate(line, inner)
		content.WriteString(mgrMoveTo(region.Y+1+i, region.X+1) + cut +
			strings.Repeat(" ", max(0, inner-mgrVisibleLength(cut))))
	}

	return out + content.String()
}

// abbreviatePhase is the four-letter badge of a phase.
func abbreviatePhase(phase string) string {
	if phase == "" {
		return mgrNoPhase
	}

	switch phase {
	case noskillsfx.PhaseDiscovery:
		return "DISC"
	case noskillsfx.PhaseDiscoveryRefinement:
		return "REVW"
	case noskillsfx.PhaseSpecProposal:
		return "DRFT"
	case noskillsfx.PhaseSpecApproved:
		return "APPR"
	case noskillsfx.PhaseExecuting:
		return "EXEC"
	case noskillsfx.PhaseBlocked:
		return "BLKD"
	case noskillsfx.PhaseCompleted:
		return "DONE"
	case noskillsfx.PhaseIdle:
		return "IDLE"
	}

	if utf8.RuneCountInString(phase) <= 4 {
		return phase
	}

	return string([]rune(phase)[:4])
}

// phaseBadgeStyle colours a phase badge.
func phaseBadgeStyle(phase string) func(string) string {
	switch phase {
	case noskillsfx.PhaseExecuting:
		return green
	case noskillsfx.PhaseDiscovery, noskillsfx.PhaseDiscoveryRefinement:
		return cyan
	case noskillsfx.PhaseBlocked:
		return red
	case noskillsfx.PhaseSpecProposal, noskillsfx.PhaseSpecApproved:
		return yellow
	default:
		return dim
	}
}

// specListItem is a row of the spec list.
type specListItem struct {
	label      string
	badge      string
	badgeStyle func(string) string
	active     bool
	dimmed     bool
	selectable bool
}

// specListItems are the specs as rows; a spec with an open tab is active.
// An empty list shows one row that cannot be selected.
func specListItems(specs []managerSpec, tabs []*managerTab) []specListItem {
	open := map[string]bool{}

	for _, tab := range tabs {
		if tab.spec != nil {
			open[*tab.spec] = true
		}
	}

	items := make([]specListItem, 0, max(1, len(specs)))

	for _, s := range specs {
		items = append(items, specListItem{
			label: s.name, badge: abbreviatePhase(s.phase), badgeStyle: phaseBadgeStyle(s.phase),
			active: open[s.name], dimmed: s.phase == noskillsfx.PhaseCompleted, selectable: true,
		})
	}

	if len(items) == 0 {
		items = append(items, specListItem{
			label: "No specs yet", badge: "", badgeStyle: nil,
			active: false, dimmed: true, selectable: false,
		})
	}

	return items
}

// specListOffset is the first row on show: the list scrolls just far
// enough to show the selected row.
func specListOffset(items, selected, viewport int) int {
	index := max(0, min(selected, max(1, items)-1))
	if viewport > 0 && index >= viewport {
		return index - viewport + 1
	}

	return 0
}

// renderSpecList draws the spec list box into region.
func renderSpecList(specs []managerSpec, tabs []*managerTab, selected int, region *muxfx.Region) string {
	border := mgrDrawBox(region, "Specs")
	if border == "" {
		return ""
	}

	items := specListItems(specs, tabs)
	inner := region.Width - 2
	viewport := region.Height - 2
	offset := specListOffset(len(items), selected, viewport)
	end := min(offset+viewport, len(items))

	var out strings.Builder

	out.WriteString(border)

	for vi := range viewport {
		index := offset + vi
		at := mgrMoveTo(region.Y+1+vi, region.X+1)

		if index >= end {
			out.WriteString(at + strings.Repeat(" ", inner))

			continue
		}

		out.WriteString(at + specListRow(&items[index], index == selected && items[index].selectable, inner))
	}

	out.WriteString(specListScrollbar(region, len(items), viewport, offset))

	return out.String()
}

// specListRow is one row, cut and padded to width, inverted when selected.
func specListRow(item *specListItem, selected bool, width int) string {
	bullet := " "

	switch {
	case item.active:
		bullet = green(mgrBullet)
	case selected:
		bullet = mgrSelected
	}

	badge := ""
	if item.badge != "" {
		badge = " " + item.badgeStyle("["+item.badge+"]")
	}

	label := item.label
	if item.dimmed {
		label = dim(label)
	}

	cut := mgrTruncate(" "+bullet+" "+label+badge, width)
	pad := strings.Repeat(" ", max(0, width-mgrVisibleLength(cut)))

	if selected {
		return mgrInverse(cut + pad)
	}

	return cut + pad
}

// specListScrollbar draws the scrollbar on the right border when the list
// is longer than the box: a thumb sized and placed by the share on show.
func specListScrollbar(region *muxfx.Region, items, viewport, offset int) string {
	if items <= viewport || viewport <= 0 {
		return ""
	}

	col := region.X + region.Width - 1
	thumb := max(1, int(math.Round(float64(viewport)/float64(items)*float64(viewport))))
	scrollable := items - viewport
	top := int(math.Round(float64(offset) / float64(scrollable) * float64(viewport-thumb)))

	var out strings.Builder

	for i := range viewport {
		at := mgrMoveTo(region.Y+1+i, col)

		if i >= top && i < top+thumb {
			out.WriteString(at + mgrThumb)
		} else {
			out.WriteString(at + dim(mgrTrack))
		}
	}

	return out.String()
}

// managerRoadmap is the phase roadmap with the current step marked; IDLE
// for no phase or IDLE.
func managerRoadmap(phase *string) string {
	if phase == nil || *phase == noskillsfx.PhaseIdle {
		return noskillsfx.PhaseIdle
	}

	mapped := *phase

	switch mapped {
	case noskillsfx.PhaseDiscoveryRefinement:
		mapped = "REVIEW"
	case noskillsfx.PhaseSpecProposal:
		mapped = "DRAFT"
	case noskillsfx.PhaseSpecApproved:
		mapped = "APPROVED"
	case noskillsfx.PhaseCompleted:
		mapped = "DONE"
	}

	steps := []string{"IDLE", "DISCOVERY", "REVIEW", "DRAFT", "APPROVED", "EXECUTING", "DONE", "IDLE"}
	parts := make([]string, 0, len(steps))

	for _, step := range steps {
		if step == mapped {
			parts = append(parts, bold("✦"+step+"✦"))
		} else {
			parts = append(parts, dim(step))
		}
	}

	return strings.Join(parts, "→")
}

// renderMonitor draws the monitor box: the mode of the active tab, or its
// spec, phase, roadmap and session.
func renderMonitor(tab *managerTab, region *muxfx.Region) string {
	var lines []string

	switch {
	case tab == nil:
		lines = []string{bold("Mode: ") + cyan("IDLE"), dim("No active spec")}
	case tab.mode == noskillsfx.SessionModeFree:
		lines = []string{bold("Mode: ") + cyan("IDLE"), dim("No active spec"), "", dim("Session: " + tab.sessionID)}
	default:
		spec, phase := "unknown", "unknown"
		if tab.spec != nil {
			spec = *tab.spec
		}

		if tab.phase != nil {
			phase = *tab.phase
		}

		// The empty line where the TypeScript monitor shows task progress
		// stays: the manager never had the progress to show.
		lines = []string{
			bold("Spec: ") + spec, bold("Phase: ") + phase, "",
			managerRoadmap(tab.phase), "", "",
			dim("Session: " + tab.sessionID),
		}
	}

	return mgrFillBox(region, "Monitor", lines)
}
