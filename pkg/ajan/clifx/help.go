// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package clifx

import (
	"flag"
	"fmt"
	"io"
	"slices"
	"strings"

	"charm.land/lipgloss/v2"
)

// headingStyle styles the help section headings. lipgloss.Fprint drops the
// styling when the writer is not a color terminal, so piped help is plain.
var headingStyle = lipgloss.NewStyle().Bold(true) //nolint:gochecknoglobals // an immutable style value

func (a *App) usageLine(cmd *Command, path []string) string {
	parts := []string{a.message("Usage:"), strings.Join(path, " ")}

	if visibleSubcommands(cmd) > 0 {
		parts = append(parts, "<command>")
	}

	parts = append(parts, "[flags]")

	if cmd.Args != "" {
		parts = append(parts, cmd.Args)
	}

	return strings.Join(parts, " ")
}

func visibleSubcommands(cmd *Command) int {
	count := 0

	for _, sub := range cmd.Subcommands {
		if !sub.Hidden {
			count++
		}
	}

	return count
}

func (a *App) writeHelp(w io.Writer, cmd *Command, path []string) {
	var b strings.Builder

	description := cmd.Long
	if description == "" {
		description = cmd.Short
	}

	if description != "" {
		b.WriteString(strings.TrimSpace(a.message(description)) + "\n\n")
	}

	b.WriteString(a.usageLine(cmd, path) + "\n")

	if len(cmd.Aliases) > 0 {
		b.WriteString("\n" + headingStyle.Render(a.message("Aliases:")) + " " + strings.Join(cmd.Aliases, ", ") + "\n")
	}

	flagWidth := a.writeCommandList(&b, cmd)

	fs := newFlagSet(cmd, path)
	fs.Bool("json", false, "write the output as JSON")
	fs.Bool("help", false, "show this help")

	b.WriteString("\n" + headingStyle.Render(a.message("Flags:")) + "\n")
	fs.VisitAll(func(f *flag.Flag) {
		b.WriteString(a.flagLine(f, flagWidth))
	})

	if visibleSubcommands(cmd) > 0 {
		b.WriteString("\n" + strings.ReplaceAll(a.message("Run '%s <command> --help' for a command's help."), "%s", strings.Join(path, " ")) + "\n")
	}

	_, _ = lipgloss.Fprint(w, b.String())
}

func commandLabel(cmd *Command) string {
	if len(cmd.Aliases) == 0 {
		return cmd.Name
	}

	return cmd.Name + " (" + strings.Join(cmd.Aliases, ", ") + ")"
}

func (a *App) flagLine(f *flag.Flag, width int) string {
	name, usage := flag.UnquoteUsage(f)

	label := "--" + f.Name
	if name != "" {
		label += " " + name
	}

	line := fmt.Sprintf("  %-*s  %s", width, label, a.message(usage))

	if f.DefValue != "" && f.DefValue != "false" && f.DefValue != "0" {
		line += fmt.Sprintf(" (default %q)", f.DefValue)
	}

	return line + "\n"
}

// A command mounted directly and under a visible group is a shortcut.
// Compare pointers so unrelated commands with the same name remain distinct.
func (a *App) writeCommandList(b *strings.Builder, cmd *Command) int {
	const defaultFlagWidth = 21
	nested := make(map[*Command]bool)
	for _, group := range cmd.Subcommands {
		if !group.Hidden {
			for _, child := range group.Subcommands {
				nested[child] = true
			}
		}
	}

	var commands, shortcuts []*Command
	width := 0
	for _, sub := range cmd.Subcommands {
		if sub.Hidden {
			continue
		}
		width = max(width, len(commandLabel(sub)))
		if nested[sub] {
			shortcuts = append(shortcuts, sub)
		} else {
			commands = append(commands, sub)
		}
	}

	write := func(title string, list []*Command) {
		if len(list) == 0 {
			return
		}
		b.WriteString("\n" + headingStyle.Render(a.message(title)) + "\n")
		for _, sub := range list {
			fmt.Fprintf(b, "  %-*s  %s\n", width, commandLabel(sub), a.message(sub.Short))
		}
	}
	if len(shortcuts) == 0 {
		write("Commands:", commands)
		return defaultFlagWidth
	}
	byName := func(a, b *Command) int { return strings.Compare(a.Name, b.Name) }
	slices.SortFunc(commands, byName)
	slices.SortFunc(shortcuts, byName)
	write("Subcommands:", commands)
	write("Shortcuts:", shortcuts)
	return width
}
