// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package doccheck

import (
	"slices"
	"testing"
	"testing/fstest"
)

func TestCoverage(t *testing.T) {
	ts := []byte("/** Described. */\nexport const a=1;\nexport type B=string;\nexport async function next(){}")
	if got := missingTS(ts); !slices.Equal(got, []string{"B", "next"}) {
		t.Fatal(got)
	}
	goSource := []byte("package test\n// T is documented.\ntype T struct{}\nfunc (*T) Read(){}\nfunc local(){}")
	missing, err := missingGo("test.go", goSource)
	if err != nil || !slices.Equal(missing, []string{"*T.Read"}) {
		t.Fatal(missing, err)
	}
}

func TestStaleDiscovery(t *testing.T) {
	example := "docs/examples/typescript/a.ts"
	guide := "docs/guides/a.md"
	repo := fstest.MapFS{
		"README.md":      {Data: []byte("read")},
		"docs/README.md": {Data: []byte("read")},
		guide:            {Data: []byte("guide")},
		example:          {Data: []byte("import * as a from 'eser/a'")},
	}
	c := &catalog{Modules: map[string]string{"eser/a": "a.ts"}, Tasks: []task{{Entry: "eser/a", Guide: guide, Example: example}}}
	if err := examples(repo, c); err != nil {
		t.Fatal(err)
	}
	if err := imports(repo, c); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{"eser/b", "@eserstack/a"} {
		repo[example].Data = []byte("import * as a from '" + bad + "'")
		if imports(repo, c) == nil {
			t.Fatal("accepted", bad)
		}
	}
	delete(repo, example)
	if examples(repo, c) == nil {
		t.Fatal("accepted missing example")
	}
}

func TestGeneratedDrift(t *testing.T) {
	for _, name := range []string{"index.json", "runtime.md", "imports.md"} {
		repo := fstest.MapFS{"docs/api/" + name: {Data: []byte("old")}}
		if generated(repo, map[string][]byte{name: []byte("new")}, name) == nil {
			t.Fatal(name)
		}
	}
}
