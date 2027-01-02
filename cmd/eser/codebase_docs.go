// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"flag"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/codebasefx/doccheck"
	"github.com/eser/stack/pkg/ajan/workflowfx"
)

func docsCommand(e *env) *clifx.Command {
	return &clifx.Command{
		Name:  "docs",
		Short: "Check the Eser documentation or regenerate its public catalog",
		Flags: func(fs *flag.FlagSet) { fs.Bool("write", false, "write generated files under docs/api") },
		Run: func(c *clifx.Context) error {
			if c.Bool("write") {
				return doccheck.Generate(e.cwd)
			}
			return doccheck.Check(e.cwd)
		},
	}
}

// Keep repository checks out of the portable FFI validator registry.
type docsTool struct{}

func (docsTool) Name() string { return "docs" }
func (docsTool) Description() string {
	return "Check API coverage, examples, imports, index and backend support"
}
func (t docsTool) Run(_ context.Context, opts map[string]any) (*workflowfx.WorkflowToolResult, error) {
	root, _ := opts["root"].(string)
	if root == "" {
		root, _ = opts["cwd"].(string)
	}
	if root == "" {
		root = "."
	}
	if err := doccheck.Check(root); err != nil {
		return nil, err
	}
	return &workflowfx.WorkflowToolResult{Name: t.Name(), Passed: true}, nil
}
