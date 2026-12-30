// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package skillsfx

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"regexp"
	"slices"
	"strings"
)

var ErrConflict = errors.New("skill destination conflict")

type Change struct {
	Slug        string `json:"slug"`
	Destination string `json:"destination"`
	Action      string `json:"action"`
}

func directory(root *os.Root, name string) (bool, error) {
	item, err := root.Lstat(name)
	if errors.Is(err, fs.ErrNotExist) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("inspect %s: %w", name, err)
	}
	if !item.IsDir() {
		return false, fmt.Errorf("%w: expected directory %s", ErrConflict, name)
	}
	return true, nil
}

func filesFor(skill *Skill, version string) (map[string]string, error) {
	record, err := json.Marshal(map[string]any{"version": version, "digests": skill.Digests})
	if err != nil {
		return nil, fmt.Errorf("encode skill metadata: %w", err)
	}
	files := map[string]string{".eser.json": string(record) + "\n"}
	if skill.Files["SKILL.md"] == "" {
		return nil, fmt.Errorf("%w: missing SKILL.md", ErrCatalog)
	}
	for file, text := range skill.Files {
		if !fs.ValidPath(file) || strings.ContainsAny(file, "\\:") || file == ".eser.json" || Digest([]byte(text)) != skill.Digests[file] {
			return nil, fmt.Errorf("%w: check path and digest for %q", ErrCatalog, file)
		}
		files[file] = text
	}
	return files, nil
}

func matches(root *os.Root, dir string, files map[string]string) bool {
	for file, text := range files {
		name := path.Join(dir, file)
		for parent := path.Dir(name); parent != dir; parent = path.Dir(parent) {
			if ok, err := directory(root, parent); err != nil || !ok {
				return false
			}
		}
		info, err := root.Lstat(name)
		if err != nil || !info.Mode().IsRegular() || info.Size() != int64(len(text)) {
			return false
		}
		data, err := root.ReadFile(name)
		if err != nil || string(data) != text {
			return false
		}
	}
	return true
}

func Plan(root *os.Root, skills []Skill, version string) ([]Change, error) {
	for _, parent := range []string{".agents", ".agents/skills"} {
		if _, err := directory(root, parent); err != nil {
			return nil, err
		}
	}
	valid := regexp.MustCompile("^[a-z0-9]+(-[a-z0-9]+)*$")
	changes := make([]Change, 0, len(skills))
	for _, s := range skills {
		if !valid.MatchString(s.Slug) {
			return nil, fmt.Errorf("%w: slug %q", ErrCatalog, s.Slug)
		}
		files, err := filesFor(&s, version)
		if err != nil {
			return nil, err
		}
		dir := ".agents/skills/" + s.Slug
		exists, err := directory(root, dir)
		if err != nil {
			return nil, err
		}
		action := "install"
		if exists {
			action = "conflict"
			if matches(root, dir, files) {
				action = "unchanged"
			}
		}
		changes = append(changes, Change{Slug: s.Slug, Destination: dir, Action: action})
	}
	return changes, nil
}

// Apply reserves new destinations exclusively. Rollback removes only files
// created by this invocation, never existing skills or untracked additions.
func Apply(root *os.Root, skills []Skill, version string) (err error) {
	plan, err := Plan(root, skills, version)
	if err != nil {
		return err
	}
	for _, change := range plan {
		if change.Action == "conflict" {
			return fmt.Errorf("%w: %s", ErrConflict, change.Destination)
		}
	}
	var created []string
	defer func() {
		if err != nil {
			slices.Reverse(created)
			for _, file := range created {
				if removeErr := root.Remove(file); removeErr != nil {
					err = errors.Join(err, removeErr)
				}
			}
		}
	}()
	for idx, change := range plan {
		if change.Action == "unchanged" {
			continue
		}
		if err = root.MkdirAll(".agents/skills", 0o755); err != nil {
			return fmt.Errorf("create skills directory: %w", err)
		}
		if err = root.Mkdir(change.Destination, 0o755); err != nil {
			return fmt.Errorf("reserve %s: %w", change.Slug, err)
		}
		created = append(created, change.Destination)
		files, fileErr := filesFor(&skills[idx], version)
		if fileErr != nil {
			return fileErr
		}
		if err = writeSkill(root, change.Destination, files, &created); err != nil {
			return err
		}
	}
	return nil
}

func writeSkill(root *os.Root, dir string, files map[string]string, created *[]string) error {
	names := make([]string, 0, len(files))
	for file := range files {
		if file != "SKILL.md" {
			names = append(names, file)
		}
	}
	// Publish the discoverable entry point last.
	for _, file := range append(names, "SKILL.md") {
		name := path.Join(dir, file)
		parent := dir
		for _, part := range strings.Split(path.Dir(file), "/") {
			if part == "." {
				continue
			}
			parent = path.Join(parent, part)
			ok, err := directory(root, parent)
			if err != nil {
				return err
			}
			if !ok {
				if err = root.Mkdir(parent, 0o755); err != nil {
					return fmt.Errorf("create %s: %w", parent, err)
				}
				*created = append(*created, parent)
			}
		}
		f, err := root.OpenFile(name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
		if err != nil {
			return fmt.Errorf("create %s: %w", name, err)
		}
		*created = append(*created, name)
		_, writeErr := f.WriteString(files[file])
		if err = errors.Join(writeErr, f.Close()); err != nil {
			return fmt.Errorf("write %s: %w", name, err)
		}
	}
	return nil
}
