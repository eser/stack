// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package codebasefx_test

import (
	"errors"
	"testing"
	"testing/fstest"

	"github.com/eser/stack/pkg/ajan/codebasefx"
)

func TestInventoryRejectsUnknownOrDuplicateExports(t *testing.T) {
	t.Parallel()
	for _, dir := range []string{"new", "kit"} {
		file := &fstest.MapFile{Data: []byte(`{"name":"@eserstack/fp","exports":{".":"./mod.ts"}}`)} //nolint:exhaustruct
		tree := fstest.MapFS{"fp/package.json": file, dir + "/package.json": file}
		if _, err := codebasefx.DistributionMetadata(tree); !errors.Is(err, codebasefx.ErrInventory) {
			t.Errorf("%s: %v", dir, err)
		}
	}
}
