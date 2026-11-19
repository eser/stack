// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strconv"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/functionsfx"
	"github.com/eser/stack/pkg/ajan/functionsfx/tsgen"
	"github.com/eser/stack/pkg/ajan/nativefx"
)

// nativeTypesCommand writes the TypeScript types of the native functions into
// the packages that own them (ADR 0011). The Go function is the source: change
// its Go types or schema, run this, and the TypeScript types follow. The gate
// runs it with --check, so a change that leaves them behind fails.
func nativeTypesCommand(e *env) *clifx.Command {
	return &clifx.Command{ //nolint:exhaustruct
		Name:  "native-types",
		Short: "Generate the TypeScript types of the native functions into the packages that own them",
		Long: "Writes " + tsgen.ModuleFile + " into the package each native function names as its owner, with " +
			"the input and output types of every function it owns, from the schemas of the Go descriptors, " +
			"adds its ./native-functions export to the package.json of a new owner, and removes the file of " +
			"a package that owns no function any more. With --check it writes nothing and exits 1 when a file " +
			"is missing or differs, an export is missing, or a file has no owner.",
		Flags: func(fs *flag.FlagSet) {
			fs.Bool("check", false, "fail when a generated file or export is missing, out of date or left without an owner, and write nothing")
		},
		Run: func(c *clifx.Context) error {
			functions := functionsfx.NewRegistry()
			if err := nativefx.Register(functions); err != nil {
				return fmt.Errorf("register the native functions: %w", err)
			}

			files, err := tsgen.Files(functions.List())
			if err != nil {
				return fmt.Errorf("generate the types: %w", err)
			}

			return writeNativeTypes(e, files, c.Bool("check"))
		},
	}
}

// The export of the generated module in the package.json of its owner.
const (
	nativeExport       = "./native-functions"
	nativeExportTarget = "./" + tsgen.ModuleFile
)

var (
	errNoExportsMap  = errors.New("package.json has no exports map to add the export to")
	errNotGenerated  = errors.New("a native-functions.ts that no owner writes was not generated")
	errOwnerMissing  = errors.New("owner has no package")
	errTypesOutdated = errors.New("generated types out of date")
)

// writeNativeTypes writes the module of each owner under pkg/<owner> and adds
// its export to the owner's package.json, and removes a generated module whose
// package no longer owns a function. With check it changes nothing and fails
// when any of that is to be done.
func writeNativeTypes(e *env, files map[string][]byte, check bool) error {
	owners := make([]string, 0, len(files))
	for owner := range files {
		owners = append(owners, owner)
	}

	slices.Sort(owners)

	var stale []string

	for _, owner := range owners {
		problems, err := writeOwnerTypes(e, owner, files[owner], check)
		if err != nil {
			return err
		}

		stale = append(stale, problems...)
	}

	problems, err := removeOrphanTypes(e, files, check)
	if err != nil {
		return err
	}

	stale = append(stale, problems...)

	if len(stale) > 0 {
		for _, problem := range stale {
			_, _ = fmt.Fprintln(e.stderr, problem)
		}

		return &clifx.ExitError{
			Code: clifx.ExitFailure,
			Err: fmt.Errorf("%w: %d file(s) to change; run: go run ./cmd/eser codebase native-types",
				errTypesOutdated, len(stale)),
		}
	}

	return nil
}

// writeOwnerTypes writes the module of one owner and its export, or with check
// answers what is to be done.
func writeOwnerTypes(e *env, owner string, module []byte, check bool) ([]string, error) {
	dir := filepath.Join(e.cwd, "pkg", filepath.FromSlash(owner))
	path := filepath.Join(dir, tsgen.ModuleFile)
	manifestPath := filepath.Join(dir, "package.json")

	manifest, err := os.ReadFile(manifestPath) //nolint:gosec // G304: the package.json of a workspace package
	if errors.Is(err, os.ErrNotExist) {
		return nil, fmt.Errorf("%w: %s has no package.json at %s", errOwnerMissing, owner, dir)
	}

	if err != nil {
		return nil, fmt.Errorf("read %s: %w", manifestPath, err)
	}

	var problems []string

	existing, err := os.ReadFile(path) //nolint:gosec // G304: the generated file of a workspace package
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, fmt.Errorf("read %s: %w", path, err)
	}

	switch {
	case bytes.Equal(existing, module):
	case check:
		problems = append(problems, "out of date: "+path)
	default:
		if err := os.WriteFile(path, module, 0o644); err != nil { //nolint:gosec // G306: a repository file
			return nil, fmt.Errorf("write %s: %w", path, err)
		}

		_, _ = fmt.Fprintf(e.stdout, "wrote %s\n", path)
	}

	exported, err := hasNativeExport(manifest)
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", manifestPath, err)
	}

	switch {
	case exported:
	case check:
		problems = append(problems, "missing the "+nativeExport+" export: "+manifestPath)
	default:
		updated, err := withNativeExport(manifest)
		if err != nil {
			return nil, fmt.Errorf("add the %s export to %s: %w", nativeExport, manifestPath, err)
		}

		if err := os.WriteFile(manifestPath, updated, 0o644); err != nil { //nolint:gosec // G306: a repository file
			return nil, fmt.Errorf("write %s: %w", manifestPath, err)
		}

		_, _ = fmt.Fprintf(e.stdout,
			"added the %s export to %s; run node ./etc/scripts/gen-library-manifests.ts for its publishConfig\n",
			nativeExport, manifestPath)
	}

	return problems, nil
}

// removeOrphanTypes finds the modules under pkg/@scope/name whose package owns
// no function any more, and removes them, or with check answers them. A module
// that was not generated is left for a person to look at.
func removeOrphanTypes(e *env, files map[string][]byte, check bool) ([]string, error) {
	paths, err := filepath.Glob(filepath.Join(e.cwd, "pkg", "@*", "*", tsgen.ModuleFile))
	if err != nil {
		return nil, fmt.Errorf("find the generated modules: %w", err)
	}

	var problems []string

	for _, path := range paths {
		dir := filepath.Dir(path)
		owner := filepath.Base(filepath.Dir(dir)) + "/" + filepath.Base(dir)

		if _, owned := files[owner]; owned {
			continue
		}

		if check {
			problems = append(problems, "no native function names "+owner+" as its owner: "+path)

			continue
		}

		content, err := os.ReadFile(path) //nolint:gosec // G304: a module of a workspace package
		if err != nil {
			return nil, fmt.Errorf("read %s: %w", path, err)
		}

		if !tsgen.IsGenerated(content) {
			return nil, fmt.Errorf("%w: %s; no native function names %s as its owner", errNotGenerated, path, owner)
		}

		if err := os.Remove(path); err != nil {
			return nil, fmt.Errorf("remove %s: %w", path, err)
		}

		_, _ = fmt.Fprintf(e.stdout, "removed %s, as no native function names %s as its owner; "+
			"remove its %s export from %s by hand\n", path, owner, nativeExport, filepath.Join(dir, "package.json"))
	}

	return problems, nil
}

// hasNativeExport reports whether the exports map of a package.json names the
// generated module.
func hasNativeExport(manifest []byte) (bool, error) {
	var fields struct {
		Exports json.RawMessage `json:"exports"`
	}

	if err := json.Unmarshal(manifest, &fields); err != nil {
		return false, fmt.Errorf("decode: %w", err)
	}

	var exports map[string]json.RawMessage
	if json.Unmarshal(fields.Exports, &exports) != nil {
		return false, nil // no exports map, or one string export
	}

	_, exported := exports[nativeExport]

	return exported, nil
}

// withNativeExport adds the export of the generated module as the last member
// of the exports map of a package.json. It edits the text, so the other fields
// keep their order and layout; the new line takes the indentation of the map.
func withNativeExport(manifest []byte) ([]byte, error) {
	decoder := json.NewDecoder(bytes.NewReader(manifest))

	if token, err := decoder.Token(); err != nil || token != json.Delim('{') {
		return nil, fmt.Errorf("%w: it is not a JSON object", errNoExportsMap)
	}

	for decoder.More() {
		key, err := decoder.Token()
		if err != nil {
			return nil, fmt.Errorf("decode: %w", err)
		}

		keyEnd := decoder.InputOffset()

		if key != "exports" {
			if err := skipJSONValue(decoder); err != nil {
				return nil, err
			}

			continue
		}

		if token, err := decoder.Token(); err != nil || token != json.Delim('{') {
			return nil, errNoExportsMap
		}

		end := decoder.InputOffset() // after the {
		empty := true

		for decoder.More() {
			if _, err := decoder.Token(); err != nil {
				return nil, fmt.Errorf("decode: %w", err)
			}

			if err := skipJSONValue(decoder); err != nil {
				return nil, err
			}

			end = decoder.InputOffset()
			empty = false
		}

		outer := lineIndent(manifest, int(keyEnd))
		member := outer + "  " + strconv.Quote(nativeExport) + ": " + strconv.Quote(nativeExportTarget)

		insertion := ",\n" + member
		if empty {
			insertion = "\n" + member + "\n" + outer
		}

		updated := make([]byte, 0, len(manifest)+len(insertion))
		updated = append(updated, manifest[:end]...)
		updated = append(updated, insertion...)
		updated = append(updated, manifest[end:]...)

		return updated, nil
	}

	return nil, errNoExportsMap
}

// skipJSONValue reads one whole value from the decoder.
func skipJSONValue(decoder *json.Decoder) error {
	depth := 0

	for {
		token, err := decoder.Token()
		if err != nil {
			return fmt.Errorf("decode: %w", err)
		}

		switch token {
		case json.Delim('{'), json.Delim('['):
			depth++
		case json.Delim('}'), json.Delim(']'):
			depth--
		}

		if depth == 0 {
			return nil
		}
	}
}

// lineIndent answers the spaces and tabs that start the line holding offset.
func lineIndent(text []byte, offset int) string {
	start := bytes.LastIndexByte(text[:offset], '\n') + 1
	end := start

	for end < len(text) && (text[end] == ' ' || text[end] == '\t') {
		end++
	}

	return string(text[start:end])
}
