// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

//go:build !wasip1

package main

import (
	"encoding/json"
	"fmt"
	"os"
	"testing"
)

// handleResp is the shared wire type for stream create responses.
type handleResp struct {
	Handle string `json:"handle"`
	Error  string `json:"error"`
}

func parseHandle(t *testing.T, raw string) string {
	t.Helper()

	var resp handleResp
	if err := json.Unmarshal([]byte(raw), &resp); err != nil {
		t.Fatalf("parseHandle: unmarshal error: %v (raw=%q)", err, raw)
	}

	if resp.Error != "" {
		t.Fatalf("parseHandle: bridge returned error: %s", resp.Error)
	}

	if resp.Handle == "" {
		t.Fatalf("parseHandle: empty handle (raw=%q)", raw)
	}

	return resp.Handle
}

// Keep the walk larger than the stream buffer and independent of local build
// outputs. Both validators see files with and without a trailing newline.
func streamFixture(t *testing.T) {
	t.Helper()
	t.Chdir(t.TempDir())

	for i := range 20 {
		content := "package fixture\n"
		if i%2 == 0 {
			content = "\ufeffpackage fixture"
		}
		if err := os.WriteFile(fmt.Sprintf("file%d.go", i), []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
	}
}

// TestCodebaseWalkStreamDrainNoLeak verifies that fully draining 1000 walk
// streams leaves zero handles in the map.
func TestCodebaseWalkStreamDrainNoLeak(t *testing.T) {
	const iterations = 1000

	streamFixture(t)

	for range iterations {
		raw := bridgeCodebaseWalkFilesStreamCreate(`{"dir":".", "gitAware":false}`)
		handle := parseHandle(t, raw)

		count := 0
		for bridgeCodebaseWalkFilesStreamRead(handle) != "null" {
			count++
		}
		if count != 20 {
			t.Fatalf("unexpected stream length %d", count)
		}
	}

	codebaseWalkStreamMu.RLock()
	n := len(codebaseWalkStreamHandles)
	codebaseWalkStreamMu.RUnlock()

	if n != 0 {
		t.Errorf("walk stream drain: leaked %d handle(s) after %d iterations", n, iterations)
	}
}

// TestCodebaseWalkStreamCloseNoLeak verifies that force-closing 1000 walk
// streams leaves zero handles in the map.
func TestCodebaseWalkStreamCloseNoLeak(t *testing.T) {
	const iterations = 1000

	streamFixture(t)

	for range iterations {
		raw := bridgeCodebaseWalkFilesStreamCreate(`{"dir":".", "gitAware":false}`)
		handle := parseHandle(t, raw)
		bridgeCodebaseWalkFilesStreamClose(handle)
	}

	codebaseWalkStreamMu.RLock()
	n := len(codebaseWalkStreamHandles)
	codebaseWalkStreamMu.RUnlock()

	if n != 0 {
		t.Errorf("walk stream close: leaked %d handle(s) after %d iterations", n, iterations)
	}
}

// TestCodebaseValidateStreamDrainNoLeak verifies that fully draining 1000
// validate streams leaves zero handles in the map.
func TestCodebaseValidateStreamDrainNoLeak(t *testing.T) {
	const iterations = 1000

	streamFixture(t)

	for range iterations {
		raw := bridgeCodebaseValidateFilesStreamCreate(
			`{"dir":".", "validators":["eof","bom"], "gitAware":false}`,
		)
		handle := parseHandle(t, raw)

		count := 0
		for bridgeCodebaseValidateFilesStreamRead(handle) != "null" {
			count++
		}
		if count != 2 {
			t.Fatalf("unexpected stream length %d", count)
		}
	}

	codebaseValidateStreamMu.RLock()
	n := len(codebaseValidateStreamHandles)
	codebaseValidateStreamMu.RUnlock()

	if n != 0 {
		t.Errorf("validate stream drain: leaked %d handle(s) after %d iterations", n, iterations)
	}
}

// TestCodebaseValidateStreamCloseNoLeak verifies that force-closing 1000
// validate streams leaves zero handles in the map.
func TestCodebaseValidateStreamCloseNoLeak(t *testing.T) {
	const iterations = 1000

	streamFixture(t)

	for range iterations {
		raw := bridgeCodebaseValidateFilesStreamCreate(
			`{"dir":".", "validators":["eof","bom"], "gitAware":false}`,
		)
		handle := parseHandle(t, raw)
		bridgeCodebaseValidateFilesStreamClose(handle)
	}

	codebaseValidateStreamMu.RLock()
	n := len(codebaseValidateStreamHandles)
	codebaseValidateStreamMu.RUnlock()

	if n != 0 {
		t.Errorf("validate stream close: leaked %d handle(s) after %d iterations", n, iterations)
	}
}
