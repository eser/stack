// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"testing"
)

// web refuses a project that noskills has not initialized, before it
// listens, as `noskills web` does.
func TestRunWebRefusesAnUninitializedProject(t *testing.T) {
	t.Parallel()

	if code := runWeb([]string{"--root", t.TempDir(), "--port", "1"}); code != 1 {
		t.Errorf("runWeb() = %d, want 1", code)
	}
}
