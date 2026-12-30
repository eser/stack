// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package codebasefx_test

import (
	"encoding/json"
	"testing"

	"github.com/eser/stack/pkg/ajan/codebasefx"
)

func TestEserMigration(t *testing.T) {
	t.Parallel()
	var mapping codebasefx.EserMapping
	if err := json.Unmarshal([]byte(`{"imports":{"@eserstack/a/b":{"destination":"eser/a/b"}},"commands":{"laroux":{"destination":"eser laroux"}}}`), &mapping); err != nil {
		t.Fatal(err)
	}
	src := "// import '@eserstack/a/b'\nimport type { A } from '@eserstack/a/b'; export { B } from '@eserstack/a/b'; import(name); import('@eserstack/a/b'+suffix); import('@eserstack/a/b');"
	want := "// import '@eserstack/a/b'\nimport type { A } from 'eser/a/b'; export { B } from 'eser/a/b'; import(name); import('@eserstack/a/b'+suffix); import('eser/a/b');"
	got, notes := mapping.MigrateImports([]byte(src))
	again, _ := mapping.MigrateImports([]byte(got))
	if got != want || len(notes) != 2 || again != got {
		t.Fatalf("%s: %v", got, notes)
	}
	command := mapping.MigrateCommand("npx laroux build")
	if command != "npx eser laroux build" || mapping.MigrateCommand(command) != command {
		t.Fatal(command)
	}
}
