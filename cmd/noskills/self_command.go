// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"os"
	"path/filepath"
	"strings"

	"github.com/eser/stack/pkg/ajan/noskillsfx"
)

// envCLIPrefix overrides the command `noskills init` writes into the
// manifest, which every generated hook and wrapper runs.
const envCLIPrefix = "NOSKILLS_CLI_PREFIX"

// sameFile reports whether two paths name one file.
func sameFile(a, b string) bool {
	left, err := os.Stat(a)
	if err != nil {
		return false
	}

	right, err := os.Stat(b)
	if err != nil {
		return false
	}

	return os.SameFile(left, right)
}

// selfCommand is how a shell runs this binary: `noskills` when that name on
// PATH is this file, otherwise its absolute path, quoted when it needs it.
func selfCommand(e *env) string {
	self, err := e.executable()
	if err != nil {
		return ""
	}

	if onPath, err := e.lookPath("noskills"); err == nil && sameFile(onPath, self) {
		return "noskills"
	}

	if resolved, err := filepath.EvalSymlinks(self); err == nil {
		self = resolved
	}

	if strings.ContainsAny(self, " \t\n'\"\\$`&|;<>()*?[]#~!{}") {
		return noskillsfx.ShellQuote(self)
	}

	return self
}
