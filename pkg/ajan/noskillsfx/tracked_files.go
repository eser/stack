// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package noskillsfx

// ReadTrackedFiles is the TypeScript readTrackedFiles: the files the
// PostToolUse hook logged for this iteration, each once, in the order they
// were first logged; a missing log reads as none.
func ReadTrackedFiles(root string) []string {
	return readTrackedFiles(root)
}
