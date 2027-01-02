// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package doccheck

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"regexp"
	"slices"
	"strings"
)

// Check validates public declarations, examples, imports, discovery and backend data.
func Check(root string) error {
	c, files, err := readCatalog(root)
	if err != nil {
		return err
	}
	repo := os.DirFS(root)
	return errors.Join(
		named("validate-public-docs", publicDocs(repo, c)),
		named("validate-doc-examples", examples(repo, c)),
		named("validate-doc-imports", imports(repo, c)),
		named("validate-api-index", generated(repo, files, "imports.md", "index.json")),
		named("validate-runtime-matrix", generated(repo, files, "runtime.md")),
	)
}
func named(name string, err error) error {
	if err == nil {
		return nil
	}
	return fmt.Errorf("%s: %w", name, err)
}
func generated(repo fs.FS, files map[string][]byte, names ...string) error {
	for _, name := range names {
		b, err := fs.ReadFile(repo, "docs/api/"+name)
		if err != nil {
			return err
		}
		if !bytes.Equal(files[name], b) {
			return fmt.Errorf("stale %s, run go run ./cmd/eser codebase docs --write", name)
		}
	}
	return nil
}
func publicDocs(repo fs.FS, c *catalog) error {
	b, err := fs.ReadFile(repo, ".eser/baselines/public-docs.json")
	if err != nil {
		return err
	}
	var old map[string][]string
	if err = json.Unmarshal(b, &old); err != nil {
		return err
	}
	now, err := coverage(repo, c)
	if err != nil {
		return err
	}
	var changes []string
	for file, names := range now {
		for _, name := range names {
			if !slices.Contains(old[file], name) {
				changes = append(changes, file+" missing documentation for "+name)
			}
		}
	}
	for file, names := range old {
		for _, name := range names {
			if !slices.Contains(now[file], name) {
				changes = append(changes, file+" remove "+name+" from public-docs.json")
			}
		}
	}
	slices.Sort(changes)
	if len(changes) > 0 {
		return errors.New(strings.Join(changes, "\n"))
	}
	return nil
}
func examples(repo fs.FS, c *catalog) error {
	seen := map[string]bool{}
	for _, row := range c.Tasks {
		if !strings.HasPrefix(row.Example, "docs/examples/") || (!strings.HasSuffix(row.Example, ".ts") && !strings.HasSuffix(row.Example, "_test.go")) {
			return fmt.Errorf("invalid example %s", row.Example)
		}
		for _, file := range []string{row.Guide, row.Example} {
			info, err := fs.Stat(repo, file)
			if err != nil {
				return err
			}
			if info.IsDir() || info.Size() == 0 {
				return fmt.Errorf("empty example or guide %s", file)
			}
		}
		seen[row.Example] = true
	}
	return fs.WalkDir(repo, "docs/examples", func(file string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if !d.IsDir() && (strings.HasSuffix(file, ".ts") || strings.HasSuffix(file, ".go")) && !seen[file] {
			return fmt.Errorf("unlisted example %s", file)
		}
		return nil
	})
}

var specifier = regexp.MustCompile("[`\\\"']((?:eser|@eserstack)/[\\w./-]+)[`\\\"']")

func imports(repo fs.FS, c *catalog) error {
	docs := []string{"README.md", "docs/README.md"}
	for _, row := range c.Tasks {
		if row.Entry != "github.com/eser/stack/pkg/ajan" && c.Modules[row.Entry] == "" {
			return fmt.Errorf("unknown entry %s", row.Entry)
		}
		docs = append(docs, row.Guide, row.Example)
	}
	// Include migrated consumer READMEs while older package guides move to v6.
	guides, err := fs.Glob(repo, packages+"*/README.md")
	if err != nil {
		return err
	}
	for _, guide := range guides {
		b, err := fs.ReadFile(repo, guide)
		if err != nil {
			return err
		}
		title, _, _ := bytes.Cut(b, []byte("\n"))
		if bytes.Contains(title, []byte("[eser/")) {
			docs = append(docs, guide)
		}
	}
	for _, file := range docs {
		b, err := fs.ReadFile(repo, file)
		if err != nil {
			return err
		}
		for _, match := range specifier.FindAllStringSubmatch(string(b), -1) {
			name := match[1]
			if strings.HasPrefix(file, "docs/migration/") && strings.HasPrefix(match[0], "`@eserstack/") {
				continue
			}
			if c.Modules[name] == "" {
				return fmt.Errorf("%s: unknown import %s", file, name)
			}
		}
		if !strings.HasSuffix(file, ".md") {
			continue
		}
		for _, m := range link.FindAllStringSubmatch(string(b), -1) {
			ref, _, _ := strings.Cut(m[1], "#")
			if ref == "" || strings.Contains(ref, ":") {
				continue
			}
			if _, err := fs.Stat(repo, path.Join(path.Dir(file), ref)); err != nil {
				return fmt.Errorf("%s: %w", file, err)
			}
		}
	}
	return nil
}
