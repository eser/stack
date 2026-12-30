// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package codebasefx_test

import (
	"testing"
	"testing/fstest"

	"github.com/eser/stack/pkg/ajan/codebasefx"
)

func TestEserPackage(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		name, from, to, a, b string
		valid                bool
	}{
		{"public", "fp", "primitives", "eser/b", "", true},
		{"hidden", "fp", "primitives", "#private", "", false},
		{"missing", "fp", "primitives", "eser/absent", "", false},
		{"cycle", "fp", "primitives", "eser/b", "eser/a", false},
		{"adapter", "ai/business", "ai/adapters", "eser/b", "", false},
		{"relative", "fp", "primitives", "../primitives/mod.js", "", false},
		{"client", "laroux", "laroux-server", "eser/b", "", false},
		{"bundler", "bundler", "laroux", "eser/b", "", false},
		{"react", "bundler", "fp", "react", "", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			tree := fstest.MapFS{}
			entries := ""
			for i, dir := range []string{tc.from, tc.to} {
				name := []string{"a", "b"}[i]
				file := "dist/" + dir + "/mod"
				if i != 0 {
					entries += ","
				}
				entries += `"./` + name + `":{"import":"./` + file + `.js","types":"./` + file + `.d.ts"}`
				tree[file+".js"] = &fstest.MapFile{Data: []byte(`import "` + []string{tc.a, tc.b}[i] + `";`)}
				tree[file+".d.ts"] = &fstest.MapFile{}
			}
			tree["package.json"] = &fstest.MapFile{Data: []byte(`{"exports":{` + entries + "}}")}
			if err := codebasefx.CheckEserPackage(tree); (err == nil) != tc.valid {
				t.Fatalf("valid=%v, got %v", tc.valid, err)
			}
		})
	}
}
