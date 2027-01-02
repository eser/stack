// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Package fsfx provides guarded reads and same-directory atomic replacements.
package fsfx

import (
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"
)

var ErrGuard = errors.New("file violates read policy")

// ReadOptions sets a byte ceiling and prohibited permission bits.
type ReadOptions struct {
	MaxBytes  int64
	Forbidden fs.FileMode
}

// ReadGuarded requires trusted parent directories. It rejects final symlinks
// and verifies the opened identity. Callers own and may clear the returned slice.
func ReadGuarded(path string, opts ReadOptions) ([]byte, error) {
	limit := opts.MaxBytes
	if limit == 0 {
		limit = 4 << 20
	}
	before, err := os.Lstat(path)
	if err != nil {
		return nil, fmt.Errorf("inspect file: %w", err)
	}
	valid := func(info fs.FileInfo) bool {
		return info.Mode().IsRegular() && info.Mode()&opts.Forbidden == 0 && info.Size() <= limit && os.SameFile(before, info)
	}
	if !valid(before) || before.Size() >= int64(^uint(0)>>1) {
		return nil, ErrGuard
	}
	f, err := os.Open(path) //nolint:gosec // Caller selects the file and the opened identity is checked below.
	if err != nil {
		return nil, fmt.Errorf("open file: %w", err)
	}
	defer func() { _ = f.Close() }()
	info, err := f.Stat()
	if err != nil || !valid(info) || info.Size() != before.Size() {
		return nil, ErrGuard
	}
	buf := make([]byte, info.Size()+1)
	n, err := io.ReadFull(f, buf)
	after, statErr := os.Lstat(path)
	if statErr != nil || !valid(after) || after.Size() != info.Size() || int64(n) != info.Size() || !errors.Is(err, io.ErrUnexpectedEOF) && !errors.Is(err, io.EOF) {
		clear(buf)
		return nil, ErrGuard
	}
	return buf[:n:n], nil
}

// WriteAtomic syncs the temporary file before replacement. On Unix a
// directory sync error means the replacement is visible but durability is
// uncertain. Windows uses os.Rename with no directory durability guarantee.
func WriteAtomic(path string, mode fs.FileMode, write func(io.Writer) error) error {
	dir := filepath.Dir(path)
	f, err := os.CreateTemp(dir, ".write-*")
	if err != nil {
		return fmt.Errorf("create temporary file: %w", err)
	}
	name := f.Name()
	committed := false
	defer func() {
		if !committed {
			_ = f.Close()
			_ = os.Remove(name)
		}
	}()
	if err = write(f); err == nil {
		err = f.Chmod(mode.Perm())
	}
	if err == nil {
		err = f.Sync()
	}
	if err = errors.Join(err, f.Close()); err != nil {
		return fmt.Errorf("prepare replacement: %w", err)
	}
	if err = os.Rename(name, path); err != nil {
		return fmt.Errorf("replace file: %w", err)
	}
	committed = true
	if runtime.GOOS != "windows" {
		d, openErr := os.Open(dir) //nolint:gosec // Sync the directory selected by the caller.
		if openErr != nil {
			return fmt.Errorf("open directory: %w", openErr)
		}
		if err = errors.Join(d.Sync(), d.Close()); err != nil {
			return fmt.Errorf("sync directory: %w", err)
		}
	}
	return nil
}
