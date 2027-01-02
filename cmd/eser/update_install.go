// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"syscall"

	"github.com/eser/stack/pkg/ajan/fsfx"
)

// The npm launcher verifies its content-addressed cache on every invocation.
// Legacy platform packages keep their binary directly under node_modules.
func npmInstalled(self string) bool {
	if slices.Contains(strings.Split(filepath.ToSlash(self), "/"), "node_modules") {
		return true
	}
	name := strings.TrimSuffix(filepath.Base(self), ".exe")
	return strings.HasPrefix(name, "eser-v") && strings.HasSuffix(name, "-eser") && isDigest(filepath.Base(filepath.Dir(self)))
}

func managedInstall(self string) bool {
	path := filepath.ToSlash(self)
	return npmInstalled(self) || strings.Contains(path, "/Cellar/") ||
		strings.Contains(path, "/nix/store/") || strings.Contains(path, "/snap/") ||
		strings.Contains(path, "/linuxbrew/")
}

func isDigest(name string) bool {
	if len(name) != sha256.Size*2 {
		return false
	}
	_, err := hex.DecodeString(name)
	return err == nil
}

func digest(data []byte) string { return fmt.Sprintf("%x", sha256.Sum256(data)) }

func resolved(path string) string {
	if real, err := filepath.EvalSymlinks(path); err == nil {
		return real
	}
	return path
}

// Scope overrides to one installation. An updated binary publishes subsequent
// updates to the same directory, without building a chain of launchers.
func updateDir(e *env, self string) (dir string, child bool, err error) {
	home, err := e.homeDir()
	if err != nil {
		return "", false, fmt.Errorf("locate update directory: %w", err)
	}
	if !filepath.IsAbs(home) {
		return "", false, errors.New("update directory requires an absolute home path")
	}
	root := resolved(filepath.Join(resolved(home), ".local", "share", "eser", "updates"))
	parent := filepath.Dir(self)
	if filepath.Dir(parent) == root && isDigest(filepath.Base(parent)) {
		return parent, true, nil
	}
	return filepath.Join(root, digest([]byte(self))), false, nil
}

func writeUpdate(file string, mode fs.FileMode, data []byte) error {
	return fsfx.WriteAtomic(file, mode, func(w io.Writer) error { _, err := w.Write(data); return err })
}

func replaceSelf(e *env, binary []byte, latest string) (string, error) {
	if len(binary) == 0 {
		return "", errNoBinaryInArchive
	}
	self, err := e.executable()
	if err != nil {
		return "", fmt.Errorf("locate running binary: %w", err)
	}
	self = resolved(self)
	dir, child, homeErr := updateDir(e, self)
	if !child && e.goos != "windows" && !managedInstall(self) {
		err = writeUpdate(self, 0755, binary)
		if err == nil {
			return "", nil
		}
		if !errors.Is(err, fs.ErrPermission) && !errors.Is(err, syscall.EROFS) {
			return "", fmt.Errorf("replace %s: %w", self, err)
		}
	}
	if homeErr != nil {
		return "", homeErr
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return "", fmt.Errorf("create user update directory: %w", err)
	}
	hash := digest(binary)
	target := filepath.Join(dir, hash+"-"+binaryName(e))
	if err := writeUpdate(target, 0700, binary); err != nil {
		return "", fmt.Errorf("install user binary: %w", err)
	}
	// Commit the selector last. A failed update leaves the previous selection intact.
	if err := writeUpdate(filepath.Join(dir, "active"), 0600, []byte(latest+" "+hash+"\n")); err != nil {
		return "", fmt.Errorf("activate user binary: %w", err)
	}
	return "Using per-user CLI " + target, nil
}

func activeUpdate(e *env) (string, error) {
	self, err := e.executable()
	if err != nil {
		return "", nil
	}
	dir, child, err := updateDir(e, resolved(self))
	if child || err != nil {
		return "", nil
	}
	record, err := fsfx.ReadGuarded(filepath.Join(dir, "active"), fsfx.ReadOptions{MaxBytes: 256})
	if errors.Is(err, fs.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("read active update: %w", err)
	}
	tag, hash, _ := strings.Cut(strings.TrimSpace(string(record)), " ")
	v, err := stableVersion(tag)
	if err != nil || !isDigest(hash) {
		return "", errors.New("invalid update selector")
	}
	if !newerThan(v, e.version) {
		return "", nil
	}
	file := filepath.Join(dir, hash+"-"+binaryName(e))
	data, err := fsfx.ReadGuarded(file, fsfx.ReadOptions{MaxBytes: maxArchiveBytes})
	if err != nil {
		return "", fmt.Errorf("read user binary: %w", err)
	}
	if digest(data) != hash {
		return "", errChecksum
	}
	return file, nil
}

func runInstalled(ctx context.Context, e *env, args []string) int {
	if e.version == "dev" || e.getenv("ESER_USE_BUNDLED") == "1" {
		return run(ctx, e, args)
	}
	file, err := activeUpdate(e)
	if err == nil && file == "" {
		return run(ctx, e, args)
	}
	if err == nil {
		var code int
		code, err = e.runProcess(ctx, e, file, args, e.cwd)
		if err == nil {
			return code
		}
	}
	_, _ = fmt.Fprintf(e.stderr, "eser: %v. Set ESER_USE_BUNDLED=1 to run the original CLI.\n", err)
	return 1
}
