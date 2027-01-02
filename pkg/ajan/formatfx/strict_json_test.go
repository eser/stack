// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package formatfx_test

import (
	"errors"
	"testing"

	"github.com/eser/stack/pkg/ajan/formatfx"
)

type document struct {
	Name string `json:"name"`
}

func (d document) Validate() error {
	if d.Name == "" {
		return errors.New("missing name")
	}
	return nil
}

func TestDecodeStrict(t *testing.T) {
	t.Parallel()
	opts := formatfx.StrictJSONOptions{MaxDepth: 1, MaxBytes: 64}
	for _, s := range []string{"", "{}", "{", `{"Name":"a"}`, `{"name":"a","name":"b"}`, `{"name":"a","other":0}`, `{"name":"a"} {}`, "{\"name\":\"\xff\"}"} {
		if _, err := formatfx.DecodeStrict[document]([]byte(s), opts); err == nil {
			t.Errorf("accepted %q", s)
		}
	}
	if d, err := formatfx.DecodeStrict[document]([]byte(`{"name":"x"}`), opts); err != nil || d.Name != "x" {
		t.Fatal(d, err)
	}
	if !errors.Is(formatfx.ValidateJSON([]byte("[[]]"), opts), formatfx.ErrNestingTooDeep) {
		t.Fatal("depth")
	}
	opts.RequireCanonical = true
	if !errors.Is(formatfx.ValidateJSON([]byte("[ 1 ]"), opts), formatfx.ErrNonCanonical) {
		t.Fatal("canonical")
	}
	opts.MaxBytes = 2
	if !errors.Is(formatfx.ValidateJSON([]byte("[1]"), opts), formatfx.ErrJSONSize) {
		t.Fatal("size")
	}
}
