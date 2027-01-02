// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package fsfx_test

import (
	"io"
	"os"
	"path/filepath"
	"runtime"
	"testing"

	"github.com/eser/stack/pkg/ajan/fsfx"
	"github.com/stretchr/testify/require"
)

func TestGuard(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	p := filepath.Join(dir, "x")
	write := func(w io.Writer) error { _, err := io.WriteString(w, "abc"); return err }
	require.NoError(t, fsfx.WriteAtomic(p, 0600, write))
	require.Error(t, fsfx.WriteAtomic(p, 0600, func(io.Writer) error { return io.ErrClosedPipe }))
	require.Error(t, fsfx.WriteAtomic(p, 0600, func(w io.Writer) error { return w.(io.Closer).Close() }))
	require.Error(t, fsfx.WriteAtomic(dir, 0600, write))
	files, err := os.ReadDir(dir)
	require.NoError(t, err)
	require.Len(t, files, 1)
	_, err = fsfx.ReadGuarded(dir, fsfx.ReadOptions{})
	require.ErrorIs(t, err, fsfx.ErrGuard)
	data, err := fsfx.ReadGuarded(p, fsfx.ReadOptions{MaxBytes: 3})
	require.NoError(t, err)
	require.Equal(t, "abc", string(data))
	for _, opts := range []fsfx.ReadOptions{{MaxBytes: 2}, {Forbidden: 0400}} {
		_, err = fsfx.ReadGuarded(p, opts)
		require.ErrorIs(t, err, fsfx.ErrGuard)
	}
	if runtime.GOOS != "windows" {
		require.NoError(t, os.Symlink(p, p+"link"))
		_, err = fsfx.ReadGuarded(p+"link", fsfx.ReadOptions{})
		require.ErrorIs(t, err, fsfx.ErrGuard)
	}
}
