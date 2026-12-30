// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package skillsfx_test

import (
	"errors"
	"os"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/eser/stack"
	"github.com/eser/stack/pkg/ajan/skillsfx"
)

func TestCatalog(t *testing.T) {
	t.Parallel()
	catalog, err := skillsfx.Load(stack.SkillSources)
	if err != nil {
		t.Fatal(err)
	}
	if len(catalog.Skills) < 18 {
		t.Fatal("missing skills")
	}
	root, err := os.OpenRoot(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = root.Close() }()
	if err = skillsfx.Apply(root, catalog.Skills, catalog.Version); err != nil {
		t.Fatal(err)
	}
	plan, err := skillsfx.Plan(root, catalog.Skills, catalog.Version)
	if err != nil {
		t.Fatal(err)
	}
	for i, item := range plan {
		s := catalog.Skills[i]
		content, readErr := root.ReadFile(item.Destination + "/SKILL.md")
		if readErr != nil || item.Action != "unchanged" || string(content) != s.Agent || !strings.HasPrefix(s.Agent, "---\nname: "+s.Slug+"\n") || s.Human == s.Agent {
			t.Errorf("check %s: %v", s.Slug, readErr)
		}
	}
	if err = root.WriteFile(plan[0].Destination+"/SKILL.md", []byte("my edit"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err = skillsfx.Apply(root, catalog.Skills, catalog.Version); !errors.Is(err, skillsfx.ErrConflict) {
		t.Fatalf("expected conflict: %v", err)
	}
}

func TestInvalidSource(t *testing.T) {
	t.Parallel()
	for _, data := range []string{`[{"slug":"../unsafe"}]`, `[{"slug":"example","source":"private.md","agent":"x","summary":"x","title":"x"}]`} {
		source := fstest.MapFS{"VERSION": {Data: []byte("test")}, "docs/skills.json": {Data: []byte(data)}, "private.md": {Data: []byte("private")}}
		if _, err := skillsfx.Load(source); !errors.Is(err, skillsfx.ErrCatalog) {
			t.Fatalf("unexpected error %v", err)
		}
	}
}

func TestUntrustedInstall(t *testing.T) {
	t.Parallel()
	catalog, err := skillsfx.Load(stack.SkillSources)
	if err != nil {
		t.Fatal(err)
	}
	root, err := os.OpenRoot(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = root.Close() }()
	selected, err := catalog.Resolve([]string{"contributing", "code-of-conduct"})
	if err != nil || len(selected) != 2 || selected[0].Slug != "code-of-conduct" {
		t.Fatalf("dependency closure: %v", err)
	}
	selected[0].Files["../escape"] = "outside"
	if err = skillsfx.Apply(root, selected, catalog.Version); !errors.Is(err, skillsfx.ErrCatalog) {
		t.Fatalf("unsafe file: %v", err)
	}
	if err = root.Symlink(".", ".agents"); err != nil {
		t.Skipf("symlink unavailable: %v", err)
	}
	if err = skillsfx.Apply(root, selected, catalog.Version); !errors.Is(err, skillsfx.ErrConflict) {
		t.Fatalf("symlink: %v", err)
	}
}

func TestRejectInvalidCatalog(t *testing.T) {
	t.Parallel()
	const record = `{"slug":"sample","title":"Title","summary":"Summary","agent":"Read it","source":".agents/skills/sample/SKILL.md"}`
	for _, tc := range []struct{ records, body string }{
		{record + "," + record, ""},
		{record, "[missing](references/unknown.md)"},
		{strings.Replace(record, "}", `,"dependencies":["absent"]}`, 1), ""},
		{strings.Replace(record, "}", `,"private":true}`, 1), ""},
	} {
		source := fstest.MapFS{
			"VERSION":                        {Data: []byte("test")},
			"docs/skills.json":               {Data: []byte("[" + tc.records + "]")},
			".agents/skills/sample/SKILL.md": {Data: []byte("---\nname: sample\n---\n" + tc.body)},
		}
		if _, err := skillsfx.Load(source); !errors.Is(err, skillsfx.ErrCatalog) {
			t.Errorf("accepted %s %s: %v", tc.records, tc.body, err)
		}
	}
}
