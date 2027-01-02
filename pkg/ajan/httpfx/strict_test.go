// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package httpfx

import (
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/eser/stack/pkg/ajan/formatfx"
)

func TestStrictRequest(t *testing.T) {
	for _, input := range []string{"{}", "{}{}", "{\"x\":1}", "{}          "} {
		c := &Context{Request: httptest.NewRequest("POST", "/", strings.NewReader(input)), ResponseWriter: httptest.NewRecorder()}
		_, err := ParseJSONBodyStrict[struct{}](c, formatfx.StrictJSONOptions{MaxBytes: 10, MaxDepth: 3, RequireCanonical: false})
		if (err == nil) != (input == "{}") {
			t.Fatal(input, err)
		}
	}
}
