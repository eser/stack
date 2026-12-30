// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package codebasefx

import (
	"fmt"
	"strings"
)

// EserMapping is the shared inventory used by packaging and migration.
type EserMapping struct {
	Imports map[string]struct {
		Destination string `json:"destination"`
	} `json:"imports"`
	Commands map[string]struct {
		Destination string `json:"destination"`
	} `json:"commands"`
}

// MigrateImports preserves comments, quoting and all bytes outside module names.
func (m EserMapping) MigrateImports(src []byte) (string, []string) {
	tokens := significantTokens(lexTS(src))
	var out strings.Builder
	var notes []string
	offset := 0
	for i, t := range tokens {
		if t.Kind != tsIdent || (i > 0 && isPunct(tokens[i-1], ".")) {
			continue
		}
		var arg *tsToken
		switch t.Text {
		case "import":
			arg = specifierAfterImport(tokens, i)
		case "export":
			arg = specifierAfterExport(tokens, i)
		case "require":
			arg = callArgument(tokens, i)
		default:
			continue
		}
		if arg == nil || (arg.Kind == tsTemplate && strings.HasSuffix(arg.Text, "${")) || (i+3 < len(tokens) && isPunct(tokens[i+1], "(") && !isPunct(tokens[i+3], ")") && !isPunct(tokens[i+3], ",")) {
			if i+1 < len(tokens) && isPunct(tokens[i+1], "(") {
				notes = append(notes, fmt.Sprintf("line %d: review computed %s", t.Line, t.Text))
			}
			continue
		}
		name := specifierText(*arg)
		if !strings.HasPrefix(name, "@eserstack/") {
			continue
		}
		entry, ok := m.Imports[name]
		if !ok || !strings.HasPrefix(entry.Destination, "eser/") {
			notes = append(notes, fmt.Sprintf("line %d: no mapping for %s", arg.Line, name))
			continue
		}
		if arg.Start < offset {
			continue
		}
		out.Write(src[offset : arg.Start+1])
		out.WriteString(entry.Destination)
		offset = arg.Start + len(arg.Text) - 1
	}
	out.Write(src[offset:])
	return out.String(), notes
}

// MigrateCommand changes only the first command after an optional npx.
func (m EserMapping) MigrateCommand(command string) string {
	prefix := ""
	if strings.HasPrefix(command, "npx ") {
		prefix = "npx "
		command = strings.TrimPrefix(command, prefix)
	}
	name, _, _ := strings.Cut(command, " ")
	if entry, ok := m.Commands[name]; ok {
		return prefix + entry.Destination + command[len(name):]
	}
	return prefix + command
}
