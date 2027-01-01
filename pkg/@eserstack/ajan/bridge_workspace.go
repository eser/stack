// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

//go:build !wasip1

package main

import (
	"encoding/json"

	"github.com/eser/stack/pkg/ajan/codebasefx"
)

func bridgeCodebaseWorkspace(requestJSON string) string {
	var req struct {
		Root string `json:"root"`
	}
	type member struct {
		Path     string         `json:"path"`
		Name     string         `json:"name"`
		Manifest map[string]any `json:"manifest"`
	}
	var answer struct {
		Packages []member `json:"packages,omitempty"`
		Error    string   `json:"error,omitempty"`
	}
	if err := json.Unmarshal([]byte(requestJSON), &req); err != nil {
		answer.Error = err.Error()
		return marshalResponse(answer)
	}
	packages, err := codebasefx.DiscoverWorkspacePackages(req.Root)
	if err != nil {
		answer.Error = err.Error()
		return marshalResponse(answer)
	}
	for _, pkg := range packages {
		answer.Packages = append(answer.Packages, member{Name: pkg.Name, Path: pkg.Path, Manifest: pkg.Config.RawPackage})
	}
	return marshalResponse(answer)
}

func init() {
	register("codebaseWorkspace", bridgeCodebaseWorkspace)
}
