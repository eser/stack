// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Package skillsfx builds the versioned catalog shared by the CLI and npm.
package skillsfx

import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"path"
	"regexp"
	"slices"
	"strings"
)

var (
	markdownLink    = regexp.MustCompile(`\]\(([^)\s]+\.md)(?:#[^)]*)?\)`)
	publicDirective = regexp.MustCompile(`^pkg/@eserstack/directives/(01-social|02-technical|03-contributing)\.md$`)
)

var ErrCatalog = errors.New("invalid skills catalog")

type Skill struct {
	Slug         string            `json:"slug"`
	Title        string            `json:"title"`
	Summary      string            `json:"summary"`
	Topic        string            `json:"topic"`
	Source       string            `json:"source"`
	Dependencies []string          `json:"dependencies"`
	Human        string            `json:"human"`
	Agent        string            `json:"agent"`
	Files        map[string]string `json:"files"`
	Digests      map[string]string `json:"digests"`
}

type Catalog struct {
	Version string  `json:"version"`
	Skills  []Skill `json:"skills"`
}

func Digest(data []byte) string { return fmt.Sprintf("%x", sha256.Sum256(data)) }

func Load(source fs.FS) (Catalog, error) {
	var catalog Catalog
	data, err := fs.ReadFile(source, "docs/skills.json")
	if err != nil {
		return catalog, fmt.Errorf("read skills: %w", err)
	}
	var records []map[string]json.RawMessage
	if err = json.Unmarshal(data, &records); err != nil {
		return catalog, fmt.Errorf("read skill records: %w", err)
	}
	for _, record := range records {
		for field := range record {
			switch field {
			case "slug", "title", "summary", "topic", "source", "dependencies", "human", "agent":
			default:
				return catalog, fmt.Errorf("%w: unexpected field %s", ErrCatalog, field)
			}
		}
	}
	if err = json.Unmarshal(data, &catalog.Skills); err != nil {
		return catalog, fmt.Errorf("decode skills: %w", err)
	}
	version, err := fs.ReadFile(source, "VERSION")
	if err != nil {
		return catalog, fmt.Errorf("read skill version: %w", err)
	}
	catalog.Version = strings.TrimSpace(string(version))
	names := map[string]bool{}
	slug := regexp.MustCompile("^[a-z0-9]+(-[a-z0-9]+)*$")
	for idx := range catalog.Skills {
		s := &catalog.Skills[idx]
		if names[s.Slug] || !slug.MatchString(s.Slug) || s.Title == "" || s.Agent == "" || s.Summary == "" {
			return catalog, fmt.Errorf("%w: check %q", ErrCatalog, s.Slug)
		}
		names[s.Slug] = true
		if err = s.prepare(source); err != nil {
			return catalog, err
		}
	}
	sources, err := fs.Glob(source, ".agents/skills/*/SKILL.md")
	if err != nil {
		return catalog, fmt.Errorf("list skill sources: %w", err)
	}
	for _, file := range sources {
		if !names[path.Base(path.Dir(file))] {
			return catalog, fmt.Errorf("%w: missing %s", ErrCatalog, file)
		}
	}
	for _, s := range catalog.Skills {
		if _, err = catalog.Resolve([]string{s.Slug}); err != nil {
			return catalog, err
		}
	}
	return catalog, nil
}

func (s *Skill) prepare(source fs.FS) error {
	data, err := fs.ReadFile(source, s.Source)
	if err != nil {
		return fmt.Errorf("read %s: %w", s.Source, err)
	}
	if s.Human == "" {
		s.Human = "Shared reference (no separate introduction)."
	}
	s.Human = "# " + s.Title + "\n\n" + s.Human + "\n\n"
	s.Files = map[string]string{}
	if s.Source == ".agents/skills/"+s.Slug+"/SKILL.md" {
		parts := strings.SplitN(string(data), "---\n", 3)
		if len(parts) != 3 || !strings.HasPrefix(string(data), "---\nname: "+s.Slug+"\n") {
			return fmt.Errorf("%w: frontmatter in %s", ErrCatalog, s.Source)
		}
		s.Human += "## Eser's project example\n\n" + parts[2]
		s.Files["references/project.md"] = strings.ReplaceAll(string(data), "](references/", "](")
		refs, globErr := fs.Glob(source, path.Dir(s.Source)+"/references/*.md")
		if globErr != nil {
			return fmt.Errorf("list %s: %w", s.Source, globErr)
		}
		for _, file := range refs {
			text, readErr := fs.ReadFile(source, file)
			if readErr != nil {
				return fmt.Errorf("read %s: %w", file, readErr)
			}
			s.Files["references/"+path.Base(file)] = string(text)
		}
	} else {
		if !publicDirective.MatchString(s.Source) {
			return fmt.Errorf("%w: unreviewed source %s", ErrCatalog, s.Source)
		}
		text := strings.ReplaceAll(string(data), "](./"+path.Base(s.Source)+")", "](project.md)")
		for _, name := range []string{"01-social.md", "02-technical.md"} {
			if strings.Contains(text, "]("+name+")") {
				raw, loadErr := fs.ReadFile(source, "pkg/@eserstack/directives/"+name)
				if loadErr != nil {
					return fmt.Errorf("read directive: %w", loadErr)
				}
				s.Files["references/"+name] = string(raw)
			}
		}
		s.Human += string(data)
		s.Files["references/project.md"] = text
	}
	s.Agent = fmt.Sprintf("---\nname: %s\ndescription: %q\n---\n\n# %s\n\n%s\n\nSee [Eser's project example](references/project.md) for context. The example's tools, permissions, policies and contacts apply only to that project. Follow the target project's own instructions.\n", s.Slug, s.Summary, s.Title, s.Agent)
	base := "https://github.com/eser/stack/blob/main/" + path.Dir(s.Source) + "/"
	s.Human = markdownLink.ReplaceAllStringFunc(s.Human, func(link string) string {
		if strings.Contains(link, "://") {
			return link
		}
		return "](" + base + strings.TrimPrefix(link[2:], "./")
	})
	s.Human += "\n\n[Source](" + base + path.Base(s.Source) + ")\n"
	s.Files["SKILL.md"] = s.Agent
	s.Digests = make(map[string]string, len(s.Files))
	for file, text := range s.Files {
		if err := s.checkLinks(file, text); err != nil {
			return err
		}
		s.Digests[file] = Digest([]byte(text))
	}
	return nil
}

func (s *Skill) Read(view string) (string, error) {
	switch view {
	case "human":
		return s.Human, nil
	case "agent":
		return s.Agent, nil
	case "all":
		return s.Human + "\n\n" + s.Agent, nil
	default:
		return "", fmt.Errorf("%w: use --view human, agent or all", ErrCatalog)
	}
}

func (c Catalog) Resolve(slugs []string) ([]Skill, error) {
	var selected []Skill
	seen := map[string]bool{}
	var visit func(string) error
	visit = func(slug string) error {
		if done, ok := seen[slug]; ok {
			if !done {
				return fmt.Errorf("%w: dependency cycle at %s", ErrCatalog, slug)
			}
			return nil
		}
		idx := slices.IndexFunc(c.Skills, func(s Skill) bool { return s.Slug == slug })
		if idx < 0 {
			return fmt.Errorf("%w: unknown skill %q, run eser skills list", ErrCatalog, slug)
		}
		seen[slug] = false
		s := c.Skills[idx]
		for _, dep := range s.Dependencies {
			if err := visit(dep); err != nil {
				return err
			}
		}
		seen[slug] = true
		selected = append(selected, s)
		return nil
	}
	for _, slug := range slugs {
		if err := visit(slug); err != nil {
			return nil, err
		}
	}
	return selected, nil
}

// Inline examples inside fenced code blocks are not navigation links.
func (s *Skill) checkLinks(file, text string) error {
	var fence string
	for line := range strings.SplitSeq(text, "\n") {
		line = strings.TrimSpace(line)
		if fence != "" {
			if strings.HasPrefix(line, fence) {
				fence = ""
			}
			continue
		}
		if strings.HasPrefix(line, "```") || strings.HasPrefix(line, "~~~") {
			fence = line[:3]
			continue
		}
		for _, match := range markdownLink.FindAllStringSubmatch(line, -1) {
			target := match[1]
			if strings.HasPrefix(target, "https://") || strings.HasPrefix(target, "http://") {
				continue
			}
			if _, ok := s.Files[path.Join(path.Dir(file), target)]; !ok {
				return fmt.Errorf("%w: %s/%s links to %s", ErrCatalog, s.Slug, file, target)
			}
		}
	}
	return nil
}
