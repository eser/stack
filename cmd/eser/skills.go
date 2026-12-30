// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"os"
	"slices"
	"strings"

	"github.com/eser/stack"
	"github.com/eser/stack/pkg/ajan/clifx"
	"github.com/eser/stack/pkg/ajan/skillsfx"
	"golang.org/x/term"
)

var errSkillsUsage = errors.New("specify a skill from eser skills list")

func skillsCommand(e *env) *clifx.Command {
	return &clifx.Command{ //nolint:exhaustruct
		Name: "skills", Short: "Read or install the bundled skills", Subcommands: []*clifx.Command{
			{Name: "list", Short: "List available skills", Run: e.runSkills},
			{Name: "read", Short: "Read a guide or agent instructions", Args: "[slug]", Flags: func(f *flag.FlagSet) { f.String("view", "human", "human, agent or all") }, Run: e.runSkills},
			{Name: "install", Short: "Install skills under .agents/skills", Args: "[slug ...]", Flags: func(f *flag.FlagSet) {
				f.Bool("yes", false, "confirm named skills")
				f.Bool("dry-run", false, "preview without writing")
			}, Run: e.runSkills},
		},
	}
}

func (e *env) skillsJSON(value any) error {
	if err := json.NewEncoder(e.stdout).Encode(value); err != nil {
		return fmt.Errorf("write skills JSON: %w", err)
	}
	return nil
}

func (e *env) runSkills(c *clifx.Context) error {
	catalog, err := skillsfx.Load(stack.SkillSources)
	if err != nil {
		return err
	}
	prompt := &clifx.Prompter{In: e.stdin, Out: e.stderr, Env: e.environ()} //nolint:exhaustruct
	out, ok := e.stdout.(*os.File)
	interactive := !c.JSON && e.stdinIsTerminal() && ok && term.IsTerminal(int(out.Fd())) //nolint:gosec // G115: a file descriptor fits an int
	slugs := c.Args
	if c.Command.Name == "list" {
		if len(slugs) != 0 {
			return errSkillsUsage
		}
		return e.listSkills(c, catalog)
	}
	if len(slugs) == 0 {
		if !interactive {
			return errSkillsUsage
		}
		slugs, err = chooseSkills(c, prompt, catalog)
		if err != nil {
			return err
		}
	}
	selected, err := catalog.Resolve(slugs)
	if err != nil {
		return err
	}
	if c.Command.Name == "read" {
		if len(slugs) != 1 {
			return errSkillsUsage
		}
		skill := selected[len(selected)-1]
		text, readErr := skill.Read(c.String("view"))
		if readErr != nil {
			return readErr
		}
		if c.JSON {
			return e.skillsJSON(map[string]string{"slug": skill.Slug, "version": catalog.Version, "view": c.String("view"), "text": text})
		}
		if interactive && c.String("view") != "agent" && os.Getenv("NO_COLOR") == "" && os.Getenv("TERM") != "dumb" {
			guide := strings.Split(skill.Human, "\n")
			code := false
			for idx, line := range guide {
				switch {
				case strings.HasPrefix(line, "```"):
					code = !code
				case code:
					guide[idx] = "\x1b[36m" + line + "\x1b[0m"
				case strings.HasPrefix(line, "#") && strings.HasPrefix(strings.TrimLeft(line, "#"), " "):
					guide[idx] = "\x1b[1m" + strings.TrimLeft(line, "# ") + "\x1b[0m"
				}
			}
			text = strings.Join(guide, "\n") + strings.TrimPrefix(text, skill.Human)
		}
		_, err = fmt.Fprint(e.stdout, text)
		return err
	}
	if !interactive && !c.Bool("yes") && !c.Bool("dry-run") {
		return fmt.Errorf("%w and pass --yes or --dry-run", errSkillsUsage)
	}
	return e.installSkills(c, prompt, selected, catalog.Version)
}

func chooseSkills(c *clifx.Context, p *clifx.Prompter, catalog skillsfx.Catalog) ([]string, error) {
	options := make([]clifx.Option, 0, len(catalog.Skills))
	for _, s := range catalog.Skills {
		options = append(options, clifx.Option{Label: s.Slug + " - " + s.Summary, Value: s.Slug})
	}
	if c.Command.Name == "read" {
		slug, err := p.Select(c, &clifx.SelectOptions{Title: "Read a skill", Options: options}) //nolint:exhaustruct
		if err != nil {
			return nil, fmt.Errorf("select skill: %w", err)
		}
		return []string{slug}, nil
	}
	slugs, err := p.MultiSelect(c, &clifx.MultiSelectOptions{Title: "Select skills to install", Options: options}) //nolint:exhaustruct
	if err != nil {
		return nil, fmt.Errorf("select skills: %w", err)
	}
	if len(slugs) == 0 {
		return nil, errSkillsUsage
	}
	return slugs, nil
}

func (e *env) listSkills(c *clifx.Context, catalog skillsfx.Catalog) error {
	root, err := os.OpenRoot(e.cwd)
	if err != nil {
		return fmt.Errorf("open project: %w", err)
	}
	defer func() { _ = root.Close() }()
	plan, err := skillsfx.Plan(root, catalog.Skills, catalog.Version)
	if err != nil {
		return err
	}
	items := make([]map[string]any, 0, len(plan))
	topic := ""
	for i, s := range catalog.Skills {
		status := plan[i].Action
		if status == "install" {
			status = "available"
		}
		if c.JSON {
			items = append(items, map[string]any{"slug": s.Slug, "title": s.Title, "topic": s.Topic, "summary": s.Summary, "status": status, "views": []string{"human", "agent", "all"}})
			continue
		}
		if topic != s.Topic {
			topic = s.Topic
			_, _ = fmt.Fprintln(e.stdout, topic)
		}
		_, _ = fmt.Fprintf(e.stdout, "  %s  %s [%s]\n    %s (human, agent, all)\n", s.Slug, s.Title, status, s.Summary)
	}
	if c.JSON {
		return e.skillsJSON(map[string]any{"version": catalog.Version, "skills": items})
	}
	return nil
}

func (e *env) installSkills(c *clifx.Context, p *clifx.Prompter, skills []skillsfx.Skill, version string) error {
	root, err := os.OpenRoot(e.cwd)
	if err != nil {
		return fmt.Errorf("open project: %w", err)
	}
	defer func() { _ = root.Close() }()
	plan, err := skillsfx.Plan(root, skills, version)
	if err != nil {
		return err
	}
	if !c.JSON {
		for idx, change := range plan {
			_, _ = fmt.Fprintf(e.stdout, "%s %s\n", change.Action, change.Destination)
			names := []string{".eser.json"}
			for name := range skills[idx].Files {
				names = append(names, name)
			}
			slices.Sort(names)
			_, _ = fmt.Fprintln(e.stdout, "  "+strings.Join(names, ", "))
		}
	}
	if !c.Bool("dry-run") {
		if !c.Bool("yes") {
			ok, confirmErr := p.Confirm(c, &clifx.ConfirmOptions{Title: "Install these skills?"}) //nolint:exhaustruct
			if confirmErr != nil {
				return fmt.Errorf("confirm skill installation: %w", confirmErr)
			}
			if !ok {
				return nil
			}
		}
		if err = skillsfx.Apply(root, skills, version); err != nil {
			return err
		}
	}
	if c.JSON {
		return e.skillsJSON(map[string]any{"version": version, "changes": plan, "dryRun": c.Bool("dry-run")})
	}
	return nil
}
