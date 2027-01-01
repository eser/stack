// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package configfx_test

import (
	"testing"

	"github.com/eser/stack/pkg/ajan/configfx"
)

func TestPortableDocuments(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		format      configfx.FileFormat
		input, want string
	}{
		{configfx.FileFormatYAML, "ok: true\nn: 5", `{"n":5,"ok":true}`},
		{configfx.FileFormatTOML, `title = "Ada"`, `{"title":"Ada"}`},
		{configfx.FileFormatTOML, "date = 2026-01-01", ""},
		{configfx.FileFormatYAML, "x: &a 1\ny: *a", ""},
		{configfx.FileFormatYAML, "x: 1\n---\ny: 2", ""},
	} {
		if got := string(configfx.DecodeSimpleDocument(tc.format, tc.input)); got != tc.want {
			t.Errorf("%q: %s", tc.input, got)
		}
	}
}
