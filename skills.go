// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Package stack exposes the reviewed sources shared by both distributions.
package stack

import "embed"

// SkillSources holds only the public catalog and its Markdown references.
//
//go:embed VERSION docs/skills.json pkg/@eserstack/directives/*.md .agents/skills/*/SKILL.md .agents/skills/*/references/*.md
var SkillSources embed.FS
