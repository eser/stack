// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"strings"

	"github.com/eser/stack/pkg/ajan/clifx"
)

// The legacy commands parse their own flags and render their own missing
// argument prompts. Check surplus words before any project migration or write.
func checkArguments(name string, args []string) error {
	switch name {
	case "web", "purge":
		// Dashboard flags take separate values. Purge has its own strict parser
		// for restore entries, categories and mode flags.
		return nil
	case "next", "status", "watch", "ledger":
		args = stripOutputFlag(args)
	case "spec":
		switch {
		case len(args) > 0 && args[0] == "list":
			args = stripOutputFlag(args)
		case len(args) > 1 && (args[1] == "next" || args[1] == "ledger"):
			args = stripOutputFlag(args)
		case len(args) > 1 && args[1] == "split":
			_, args = splitInto(args)
		}
	}
	var words []string
	for i, arg := range args {
		if arg == "--" {
			words = append(words, args[i+1:]...)
			break
		}
		if !strings.HasPrefix(arg, "-") || arg == "-" {
			words = append(words, arg)
		}
	}
	return clifx.ValidateArgs(argumentUsage(name, words), words)
}

func argumentUsage(name string, words []string) string {
	sub := ""
	if len(words) > 0 {
		sub = words[0]
	}
	switch name {
	case "spec":
		return specUsage(words)
	case "ledger", "validate":
		return "[spec]"
	case "block", "wontfix":
		return "[reason...]"
	case "learn":
		switch sub {
		case "list":
			return "[action]"
		case "remove", "promote":
			return "[action] [index]"
		default:
			return "[text...]"
		}
	case "rule", "concern":
		if sub == "add" || name == "rule" && sub == "promote" {
			return "[action] [text...]"
		}
		if name == "concern" && sub == "remove" {
			return "[action] [id]"
		}
		return "[action]"
	case "pack":
		if sub == "list" {
			return "[action]"
		}
		return "[action] [package]"
	case "diagrams":
		if sub == "verify" {
			return "[action] [file]"
		}
		return "[action]"
	case "session", "config":
		return "[action]"
	default:
		return ""
	}
}

func specUsage(words []string) string {
	if len(words) == 0 || words[0] == "list" || words[0] == "help" {
		return "[action]"
	}
	if words[0] == "new" {
		return "[action] [description...]"
	}
	if len(words) > 1 {
		switch words[1] {
		case "revisit":
			return "[spec] [revisit] [reason]"
		case "section":
			if len(words) > 2 && words[2] == "list" {
				return "[spec] [section] [list]"
			}
			return "[spec] [section] [id] [action] [text...]"
		case "block", "wontfix", "delegate", "followup", "learn":
			return "[spec] [action] [args...]"
		case "ac", "task", "note":
			if len(words) > 2 && words[2] == "add" {
				return "[spec] [action] [add] [text...]"
			}
			return "[spec] [action] [list]"
		}
	}
	return "[spec] [action]"
}
