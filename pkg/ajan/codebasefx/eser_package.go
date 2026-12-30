// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package codebasefx

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"path"
	"strings"
)

var errEserImport = errors.New("invalid eser module graph")

type eserExport struct {
	Import string `json:"import"`
	Types  string `json:"types"`
}

func eserOwner(file string) string {
	name, _, _ := strings.Cut(strings.TrimPrefix(file, "dist/"), "/")
	return name
}

// CheckEserPackage validates the staged distribution independently of workspace
// resolution. Both declarations and executable modules must use public edges.
func CheckEserPackage(tree fs.FS) error {
	data, err := fs.ReadFile(tree, "package.json")
	if err != nil {
		return fmt.Errorf("read candidate manifest: %w", err)
	}
	var manifest struct {
		Exports map[string]eserExport `json:"exports"`
	}
	if err = json.Unmarshal(data, &manifest); err != nil {
		return fmt.Errorf("decode candidate exports: %w", err)
	}
	if len(manifest.Exports) == 0 {
		return fmt.Errorf("%w: no exports", errEserImport)
	}
	graph := map[string][]string{}
	seen := map[string]bool{}
	for name, entry := range manifest.Exports {
		for _, target := range []string{entry.Import, entry.Types} {
			file := strings.TrimPrefix(target, "./")
			if seen[file] {
				continue
			}
			seen[file] = true
			src, readErr := fs.ReadFile(tree, file)
			if readErr != nil {
				return fmt.Errorf("read %s target %s: %w", name, file, readErr)
			}
			for _, imp := range extractTSImports(src) {
				dest, reason := eserDependency(file, imp.Specifier, manifest.Exports)
				if reason != "" {
					return fmt.Errorf("%w: %s:%d imports %q: %s", errEserImport, file, imp.Line, imp.Specifier, reason)
				}
				if dest != "" && dest != eserOwner(file) {
					graph[eserOwner(file)] = append(graph[eserOwner(file)], dest)
				}
			}
		}
	}
	if cycles := detectCycles(graph); len(cycles) > 0 {
		return fmt.Errorf("%w: cycle %s", errEserImport, strings.Join(cycles[0], " -> "))
	}
	return nil
}

func eserDependency(file, spec string, exports map[string]eserExport) (string, string) {
	var dest string
	switch {
	case strings.HasPrefix(spec, "@eserstack/"), strings.HasPrefix(spec, "#"):
		return "", "use a public eser subpath"
	case spec == "eser", strings.HasPrefix(spec, "eser/"):
		target, ok := exports["."+strings.TrimPrefix(spec, "eser")]
		if !ok {
			return "", "undeclared public path"
		}
		dest = strings.TrimPrefix(target.Import, "./")
	case strings.HasPrefix(spec, "."):
		dest = path.Join(path.Dir(file), spec)
		if eserOwner(dest) != eserOwner(file) {
			return "", "relative path crosses a module boundary"
		}
	default:
		return "", larouxBoundaryViolation(eserstackPkgDir+strings.TrimPrefix(file, "dist/"), resolveLarouxImport("", spec))
	}
	if strings.Contains(file, "/business/") && strings.Contains(dest, "/adapters/") {
		return "", "business code cannot depend on adapters"
	}
	_, sub, _ := strings.Cut(strings.TrimPrefix(dest, "dist/"), "/")
	target := larouxImportTarget{pkg: eserstackScope + eserOwner(dest), sub: sub}
	return eserOwner(dest), larouxBoundaryViolation(eserstackPkgDir+strings.TrimPrefix(file, "dist/"), target)
}
