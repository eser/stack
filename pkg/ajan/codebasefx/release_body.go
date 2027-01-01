// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package codebasefx

import (
	"errors"
	"fmt"
	"strings"
	"unicode"
	"unicode/utf16"
)

// ReleaseBody selects the same entry for the CLI, CI and GitHub sync.
func ReleaseBody(text, tag, repository string) (string, string, error) {
	entries := ParseChangelogText(text)
	if len(entries) == 0 {
		return "", "", errors.New("no release headings found in CHANGELOG.md") //nolint:err113
	}

	target := entries[0].Tag
	if tag != "" {
		target = NormalizeTag(tag)
	}

	var entry *ChangelogEntry

	for i := range entries {
		if entries[i].Tag == target {
			entry = &entries[i]
		}
	}

	if entry == nil {
		return target, "", fmt.Errorf("no matching changelog section found for %s", target) //nolint:err113
	}

	return target, FitReleaseNotes(entry.Notes, repository, 125_000), nil
}

func noteLength(text string) int {
	total := 0
	for _, r := range text {
		total += utf16.RuneLen(r)
	}
	return total
}

// FitReleaseNotes keeps whole sections, ignoring headings inside fenced examples.
func FitReleaseNotes(notes, repository string, limit int) string {
	if noteLength(notes) <= limit {
		return notes
	}
	heading, _, _ := strings.Cut(notes, "\n")
	title := strings.TrimSpace(strings.TrimPrefix(heading, "##"))
	version, _, _ := strings.Cut(title, " ")
	anchor := strings.Map(func(r rune) rune {
		switch {
		case unicode.IsLetter(r) || unicode.IsNumber(r):
			return unicode.ToLower(r)
		case unicode.IsSpace(r) || r == '-':
			return '-'
		default:
			return -1
		}
	}, title)
	link := "https://github.com/" + repository + "/blob/v" + version + "/CHANGELOG.md#" + anchor
	suffix := " in [CHANGELOG.md](" + link + ")._\n"
	closing := "_The rest did not fit in the GitHub Release; read it" + suffix
	positions := []int{}
	names := []string{}
	fenced := false
	offset := 0
	for line := range strings.SplitSeq(notes, "\n") {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "```") || strings.HasPrefix(trimmed, "~~~") {
			fenced = !fenced
		}
		if !fenced && strings.HasPrefix(line, "### ") {
			positions = append(positions, offset)
			names = append(names, strings.TrimSpace(line[4:]))
		}
		offset += len(line) + 1
	}
	kept := notes
	for i := len(positions) - 1; i >= 0; i-- {
		kept = strings.TrimRightFunc(notes[:positions[i]], unicode.IsSpace)
		pronoun := "it"
		if len(names)-i > 1 {
			pronoun = "them"
		}
		closing = "_" + strings.Join(names[i:], ", ") + " did not fit in the GitHub Release; read " + pronoun + suffix
		if noteLength(kept)+2+noteLength(closing) <= limit {
			return kept + "\n\n" + closing
		}
	}
	if noteLength(heading)+2+noteLength(closing) > limit {
		closing = "_The rest did not fit in the GitHub Release; read it" + suffix
	}
	budget := limit - noteLength(closing) - 2
	end := 0
	for line := range strings.SplitAfterSeq(kept, "\n") {
		budget -= noteLength(line)
		if budget < 0 {
			break
		}
		end += len(line)
	}
	if end == 0 {
		return ""
	}
	return strings.TrimRightFunc(kept[:end], unicode.IsSpace) + "\n\n" + closing
}
