// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package doccheck

import (
	"bytes"
	"go/ast"
	"go/format"
	"go/parser"
	"go/token"
	"io/fs"
	"regexp"
	"slices"
	"strings"
)

var declaration = regexp.MustCompile(`(?m)^export (?:declare )?(?:async )?(?:const|let|var|function\*?|class|type|interface|enum) (\w+)`)

func missingTS(data []byte) []string {
	var missing []string
	for _, loc := range declaration.FindAllSubmatchIndex(data, -1) {
		before := bytes.TrimSpace(data[:loc[0]])
		start := bytes.LastIndex(before, []byte("/*"))
		if start < 0 || !bytes.HasPrefix(before[start:], []byte("/**")) || bytes.Index(before[start:], []byte("*/")) != len(before)-start-2 {
			missing = append(missing, string(data[loc[2]:loc[3]]))
		}
	}
	return missing
}

func missingGo(file string, data []byte) ([]string, error) {
	set := token.NewFileSet()
	src, err := parser.ParseFile(set, file, data, parser.ParseComments|parser.SkipObjectResolution)
	if err != nil {
		return nil, err
	}
	var missing []string
	for _, decl := range src.Decls {
		switch d := decl.(type) {
		case *ast.FuncDecl:
			if d.Name.IsExported() && d.Doc == nil {
				name := d.Name.Name
				if d.Recv != nil {
					var recv bytes.Buffer
					if err := format.Node(&recv, set, d.Recv.List[0].Type); err != nil {
						return nil, err
					}
					name = recv.String() + "." + name
				}
				missing = append(missing, name)
			}
		case *ast.GenDecl:
			if d.Doc != nil {
				continue
			}
			for _, s := range d.Specs {
				if t, ok := s.(*ast.TypeSpec); ok && t.Name.IsExported() && t.Doc == nil {
					missing = append(missing, t.Name.Name)
				}
			}
		}
	}
	return missing, nil
}

func coverage(repo fs.FS, c *catalog) (map[string][]string, error) {
	out := map[string][]string{}
	seen := map[string]bool{}
	for _, file := range c.Modules {
		if seen[file] || !strings.HasPrefix(file, packages) {
			continue
		}
		seen[file] = true
		data, err := fs.ReadFile(repo, file)
		if err != nil {
			return nil, err
		}
		if missing := missingTS(data); len(missing) > 0 {
			slices.Sort(missing)
			out[file] = missing
		}
	}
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
		if !strings.HasSuffix(file, ".go") || strings.HasSuffix(file, "_test.go") {
			return nil
		}
		data, err := fs.ReadFile(repo, file)
		if err != nil {
			return err
		}
		missing, err := missingGo(file, data)
		if err != nil {
			return err
		}
		if len(missing) > 0 {
			slices.Sort(missing)
			out[file] = missing
		}
		return nil
	})
	return out, err
}
