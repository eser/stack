// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Package doccheck builds and checks Eser's public documentation catalog.
package doccheck

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io/fs"
	"maps"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"slices"
	"strings"

	"github.com/eser/stack/pkg/ajan/codebasefx"
)

const packages = "pkg/@eserstack/"

type task struct {
	Task    string `json:"task"`
	Entry   string `json:"entry"`
	Guide   string `json:"guide"`
	Example string `json:"example"`
}
type catalog struct {
	Version    int               `json:"schemaVersion"`
	Tasks      []task            `json:"tasks"`
	Modules    map[string]string `json:"modules"`
	GoPackages map[string]string `json:"goPackages"`
	Bindings   map[string]string `json:"bindings"`
}

func emitted(file string) bool {
	for _, suffix := range []string{".test.ts", ".test.tsx", ".d.ts", ".bench.ts", ".fixture.ts", "wasm/profile-parity-server.worker.ts"} {
		if strings.HasSuffix(file, suffix) {
			return false
		}
	}
	return strings.HasSuffix(file, ".ts") || strings.HasSuffix(file, ".tsx")
}

func modules(tree fs.FS, inv *codebasefx.DistributionInventory) (map[string]string, error) {
	m := map[string]string{
		"eser":                        "etc/scripts/eser-candidate.ts",
		"eser/core":                   "etc/scripts/eser-candidate.ts",
		"eser/cli":                    packages + "eser-bin/dispatch.ts",
		"eser/cli/main":               packages + "eser-bin/candidate.ts",
		"eser/cli/assets":             packages + "eser-bin/assets.ts",
		"eser/ai/business/completion": packages + "ai/model.ts",
		"eser/skills":                 packages + "eser-bin/skills/mod.ts",
	}
	for _, sub := range []string{"business/catalog", "business/installation", "adapters/project", "command"} {
		m["eser/skills/"+sub] = packages + "eser-bin/skills/" + sub + ".ts"
	}
	for _, entry := range inv.Imports {
		m[entry.Destination] = packages + entry.Source
	}
	for _, w := range inv.Workspace {
		var manifest struct{ Name string }
		if err := json.Unmarshal(w.Manifest, &manifest); err != nil {
			return nil, err
		}
		base, ok := inv.Imports[manifest.Name]
		if !ok {
			continue
		}
		err := fs.WalkDir(tree, w.Directory, func(file string, d fs.DirEntry, err error) error {
			if err != nil {
				return err
			}
			if d.IsDir() {
				switch d.Name() {
				case "node_modules", "dist", "fixtures", "testdata", "scripts", "examples":
					return fs.SkipDir
				}
				return nil
			}
			if !emitted(file) {
				return nil
			}
			sub := strings.TrimSuffix(strings.TrimPrefix(file, w.Directory+"/"), path.Ext(file))
			if rest, ok := strings.CutPrefix(sub, "domain/"); ok {
				sub = "business/" + rest
			}
			if _, explicit := inv.Imports[manifest.Name+"/"+sub]; !explicit {
				m[base.Destination+"/"+sub] = packages + file
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
	}
	return m, nil
}

var binding = regexp.MustCompile(`(?m)^  (\w+): \{\s*kind: "(?:call|stream)",\s*blocking: (?:true|false),\s*wasm: "(yes|no|fs)"`)
var link = regexp.MustCompile(`\[[^]]+\]\(([^)]+)\)`)

// Index source directories, including packages without a dedicated guide.
func goPackages(repo fs.FS) (map[string]string, error) {
	entries := map[string]string{}
	err := fs.WalkDir(repo, "pkg/ajan", func(file string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			if d.Name() == "testdata" || d.Name() == "fixtures" {
				return fs.SkipDir
			}
			return nil
		}
		if strings.HasSuffix(file, ".go") && !strings.HasSuffix(file, "_test.go") {
			dir := path.Dir(file)
			entries["github.com/eser/stack/"+dir] = dir
		}
		return nil
	})
	return entries, err
}

func readCatalog(root string) (*catalog, map[string][]byte, error) {
	repo := os.DirFS(root)
	tree := os.DirFS(filepath.Join(root, packages))
	inv, err := codebasefx.DistributionMetadata(tree)
	if err != nil {
		return nil, nil, err
	}
	m, err := modules(tree, inv)
	if err != nil {
		return nil, nil, err
	}
	dirs, err := goPackages(repo)
	if err != nil {
		return nil, nil, err
	}
	c := &catalog{Version: 1, Modules: m, Bindings: map[string]string{}, GoPackages: dirs}
	guide, err := fs.ReadFile(repo, "docs/README.md")
	if err != nil {
		return nil, nil, err
	}
	for _, line := range strings.Split(string(guide), "\n") {
		if !strings.HasPrefix(line, "|") || strings.Contains(line, "---") || strings.HasPrefix(line, "| Task ") {
			continue
		}
		cols := strings.Split(line, "|")
		refs := link.FindAllStringSubmatch(line, -1)
		if len(cols) != 6 || len(refs) != 2 {
			return nil, nil, fmt.Errorf("invalid discovery row %s", line)
		}
		c.Tasks = append(c.Tasks, task{strings.TrimSpace(cols[1]), strings.Trim(cols[2], " `"), "docs/" + refs[0][1], "docs/" + refs[1][1]})
	}
	if len(c.Tasks) == 0 {
		return nil, nil, fmt.Errorf("empty discovery table")
	}
	src, err := fs.ReadFile(tree, "ajan/ffi/bindings.ts")
	if err != nil {
		return nil, nil, err
	}
	for _, pair := range binding.FindAllSubmatch(src, -1) {
		c.Bindings[string(pair[1])] = string(pair[2])
	}
	if len(c.Bindings) == 0 || len(c.Bindings) != bytes.Count(src, []byte("wasm: \"")) {
		return nil, nil, fmt.Errorf("unrecognized WASM binding metadata")
	}
	var support, imports strings.Builder
	support.WriteString("# Ajan binding support\n\nGenerated from [bindings](../../pkg/@eserstack/ajan/ffi/bindings.ts). See [runtime selection](../runtime-support.md) for the meaning of fs.\n\n| Binding | Native | WASM |\n| --- | --- | --- |\n")
	for _, name := range slices.Sorted(maps.Keys(c.Bindings)) {
		fmt.Fprintf(&support, "| `%s` | yes | %s |\n", name, c.Bindings[name])
	}
	imports.WriteString("# Workspace entry points\n\nGenerated from the distribution inventory. See [all public paths](index.json) and [migration](../migration/v5-to-v6.md).\n\n| Workspace | Public import | Source |\n| --- | --- | --- |\n")
	for _, name := range slices.Sorted(maps.Keys(inv.Imports)) {
		p := inv.Imports[name]
		fmt.Fprintf(&imports, "| `%s` | `%s` | [source](../../%s%s) |\n", name, p.Destination, packages, p.Source)
	}
	data, err := json.MarshalIndent(c, "", "  ")
	if err != nil {
		return nil, nil, err
	}
	return c, map[string][]byte{"index.json": append(data, '\n'), "runtime.md": []byte(support.String()), "imports.md": []byte(imports.String())}, nil
}

// Generate writes the discovery files without updating the documentation baseline.
func Generate(root string) error {
	_, files, err := readCatalog(root)
	if err != nil {
		return err
	}
	dir := filepath.Join(root, "docs/api")
	if err = os.MkdirAll(dir, 0755); err != nil {
		return err
	}
	for name, b := range files {
		if err = os.WriteFile(filepath.Join(dir, name), b, 0644); err != nil {
			return err
		}
	}
	return nil
}
