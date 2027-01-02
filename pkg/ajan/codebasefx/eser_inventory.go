// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package codebasefx

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"regexp"
	"strings"
)

var ErrInventory = errors.New("invalid eser inventory")

// DistributionEntry pairs a workspace directory with its original package manifest.
type DistributionEntry struct {
	Directory string          `json:"directory"`
	Manifest  json.RawMessage `json:"manifest"`
}

// DistributionPath links an exported destination to a workspace source.
type DistributionPath struct {
	Destination string `json:"destination"`
	Source      string `json:"source"`
}

// DistributionInventory describes imports, commands and assets for the single package.
type DistributionInventory struct {
	Workspace []DistributionEntry         `json:"workspace"`
	Imports   map[string]DistributionPath `json:"imports"`
	Commands  map[string]DistributionPath `json:"commands"`
	Assets    map[string][]string         `json:"assets"`
}

func packageDestination(directory string) string {
	return map[string]string{
		"agents":          "ai/agents",
		"ai":              "ai",
		"ajan":            "ajan",
		"app-runtime":     "core/runtime",
		"bundler":         "bundler",
		"cache":           "core/cache",
		"codebase":        "codebase",
		"collector":       "core/collector",
		"config":          "core/config",
		"crypto":          "core/crypto",
		"cs":              "core/cs",
		"di":              "core/di",
		"events":          "core/events",
		"formats":         "core/formats",
		"fp":              "core/fp",
		"functions":       "core/functions",
		"http":            "core/http",
		"httpclient":      "core/httpclient",
		"kit":             "kit",
		"laroux":          "laroux",
		"laroux-bundler":  "laroux/bundler",
		"laroux-react":    "laroux/react",
		"laroux-server":   "laroux/server",
		"logging":         "logging",
		"noskills-client": "noskills",
		"parsing":         "core/parsing",
		"posts":           "posts",
		"primitives":      "core/primitives",
		"shell":           "shell",
		"standards":       "core/standards",
		"streams":         "core/streams",
		"test-kit":        "core/test-kit",
		"testing":         "core/testing",
		"webtransport":    "core/webtransport",
		"workflows":       "workflows",
	}[directory]
}

// DistributionMetadata reads package.json files in directory order.
func DistributionMetadata(packages fs.FS) (*DistributionInventory, error) {
	dirs, err := fs.ReadDir(packages, ".")
	if err != nil {
		return nil, fmt.Errorf("read packages: %w", err)
	}
	inventory := &DistributionInventory{Imports: map[string]DistributionPath{}, Commands: map[string]DistributionPath{}, Assets: map[string][]string{}, Workspace: []DistributionEntry{}}
	seen := map[string]bool{}
	for _, dir := range dirs {
		if !dir.IsDir() {
			continue
		}
		name := dir.Name()
		data, readErr := fs.ReadFile(packages, name+"/package.json")
		if errors.Is(readErr, fs.ErrNotExist) {
			continue
		}
		if readErr != nil {
			return nil, fmt.Errorf("read %s: %w", name, readErr)
		}
		if err := inventory.addPackage(name, data, seen); err != nil {
			return nil, err
		}
	}
	return inventory, nil
}

func (inventory *DistributionInventory) addPackage(directory string, data []byte, seen map[string]bool) error {
	var m struct {
		Name    string            `json:"name"`
		Exports map[string]string `json:"exports"`
		Bin     map[string]string `json:"bin"`
		Files   []string          `json:"files"`
	}
	if err := json.Unmarshal(data, &m); err != nil {
		return fmt.Errorf("parse %s: %w", directory, err)
	}
	inventory.Workspace = append(inventory.Workspace, DistributionEntry{Directory: directory, Manifest: data})
	base := packageDestination(directory)
	if m.Exports != nil && base == "" {
		return fmt.Errorf("%w: assign a public path to %s", ErrInventory, m.Name)
	}
	for key, file := range m.Exports {
		suffix := strings.TrimPrefix(key, ".")
		target := suffix
		if suffix == "/domain" || strings.HasPrefix(suffix, "/domain/") {
			target = "/business" + strings.TrimPrefix(suffix, "/domain")
		}
		dest := "eser/" + base + target
		// Standalone public entry points share existing workspace builds.
		switch directory + suffix {
		case "primitives/calendar", "primitives/graphs", "primitives/resilience":
			dest = "eser/core" + suffix
		case "formats/json":
			dest = "eser/formats/json"
		}
		if _, exists := inventory.Imports[m.Name+suffix]; exists || seen[dest] {
			return fmt.Errorf("%w: duplicate export %s", ErrInventory, dest)
		}
		seen[dest] = true
		inventory.Imports[m.Name+suffix] = DistributionPath{Destination: dest, Source: directory + "/" + strings.TrimPrefix(file, "./")}
	}
	for bin, file := range m.Bin {
		if _, exists := inventory.Commands[bin]; exists {
			return fmt.Errorf("%w: duplicate bin %s", ErrInventory, bin)
		}
		dest := "eser"
		if bin != "eser" {
			dest += " " + strings.TrimPrefix(bin, "eser-")
		}
		inventory.Commands[bin] = DistributionPath{Destination: dest, Source: directory + "/" + strings.TrimPrefix(file, "./")}
	}
	if m.Bin == nil && m.Exports == nil {
		if m.Files == nil || !regexp.MustCompile(`^(ajan|eser|noskills)-(wasm|(linux|darwin|win32)-(arm64|x64))$`).MatchString(directory) {
			return fmt.Errorf("%w: classify package %s", ErrInventory, m.Name)
		}
		for _, file := range m.Files {
			inventory.Assets[m.Name] = append(inventory.Assets[m.Name], directory+"/"+file)
		}
	}
	return nil
}
