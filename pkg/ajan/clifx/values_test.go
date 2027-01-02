// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package clifx_test

import (
	"bytes"
	"flag"
	"testing"

	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/stretchr/testify/require"
)

func TestTranslated(t *testing.T) {
	t.Parallel()
	var out bytes.Buffer
	var one clifx.Repeated
	var many clifx.CommaList
	a := clifx.App{
		Name: "test", Stdout: &out, Stderr: &out,
		Translate: func(v string) string { return "local " + v },
		Root: &clifx.Command{
			Flags: func(fs *flag.FlagSet) {
				fs.Var(&one, "key", "key")
				fs.Var(&many, "list", "list")
			},
			Run: func(*clifx.Context) error { return nil },
		},
	}
	require.Zero(t, a.Run(t.Context(), []string{"--help"}))
	require.Contains(t, out.String(), "local Flags:")
	out.Reset()
	require.NotZero(t, a.Run(t.Context(), []string{"--bad"}))
	require.Contains(t, out.String(), "local Usage:")
	require.Zero(t, a.Run(t.Context(), []string{"--key", "a,b", "--list=x,y", "--key=c"}))
	require.Equal(t, clifx.Repeated{"a,b", "c"}, one)
	require.Equal(t, clifx.CommaList{"x", "y"}, many)
}
