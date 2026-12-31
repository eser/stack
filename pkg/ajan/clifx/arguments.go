// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package clifx

import (
	"fmt"
	"strings"
)

// ValidateArgs checks parsed positionals against Command.Args. A word is
// required unless enclosed in brackets. The final word may repeat with
// an ellipsis, as in "<file>..." or "[args...]". An empty usage accepts none.
func ValidateArgs(usage string, args []string) error {
	fields := strings.Fields(usage)
	for i, field := range fields {
		if i >= len(args) {
			if strings.HasPrefix(field, "[") {
				return nil
			}
			return Usagef("missing argument %s", field)
		}
		if i == len(fields)-1 && strings.HasSuffix(strings.TrimSuffix(field, "]"), "...") {
			return nil
		}
	}
	if len(args) > len(fields) {
		return Usagef("unexpected argument %q", args[len(fields)])
	}
	return nil
}

// A root shortcut may also exist under a group. Prefer that group's
// spelling when the extra word names another command in the same group.
func (a *App) sibling(cmd *Command, path []string, word string) string {
	if len(path) < 2 {
		return ""
	}
	parent := a.Root
	for _, name := range path[1 : len(path)-1] {
		parent = parent.Lookup(name)
	}
	name := path[len(path)-1]
	if len(path) == 2 {
		for _, group := range parent.Subcommands {
			if group.Hidden || group.Lookup(name) != cmd {
				continue
			}
			if sub := group.Lookup(word); sub != nil && !sub.Hidden && sub != cmd {
				return strings.Join([]string{a.Name, group.Name, sub.Name}, " ")
			}
		}
	}
	if sub := parent.Lookup(word); sub != nil && !sub.Hidden && sub != cmd {
		return strings.Join(path[:len(path)-1], " ") + " " + sub.Name
	}
	return ""
}

func (a *App) checkArgs(cmd *Command, path, args []string) error {
	err := ValidateArgs(cmd.Args, args)
	if err != nil && cmd.Args == "" && len(args) == 1 {
		if suggestion := a.sibling(cmd, path, args[0]); suggestion != "" {
			return fmt.Errorf("%w\nDid you mean %q?", err, suggestion)
		}
	}
	return err
}
