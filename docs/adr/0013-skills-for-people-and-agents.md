# Read and install Eser's skills from one public catalog

## Status

Accepted on 2026-12-30. This extends [ADR 0012](0012-single-eser-package.md) in milestone
m-10. TASK-424 through TASK-431 cover the catalog, CLI and consumer tests.
The commands below describe the target interface.

## Context and Problem Statement

[Directives](../../pkg/@eserstack/directives/README.md) already explain
conduct, technical decisions and contributions in Markdown. The
[repository skills](../../.agents/skills/) give agents short instructions
with longer references. A contributor should be able to read the reasoning
before deciding whether to install any instructions in a project.

## Decision Drivers

- Make the same social and technical guidance discoverable by people and agents.
- Preserve authorship, examples, policy wording, attribution and stable links.
- Let readers browse offline without changing a project.
- Give external tools the same catalog and installation capabilities as the CLI.

## Considered Options

1. Keep directives and agent skills separate. The same rule can drift between
   two indexes and readers have to know where to look.
2. Put every explanation in the agent instructions. This increases context
   use even when an agent only needs a checklist.
3. Give each topic one identifier, shared references and audience-specific
   entry points. This adds validation work but keeps the source readable.

## Decision Outcome

Choose option 3. Publish `eser/skills` inside the single `eser` tarball.
The old directives directory contains documents only. Preserve its links
during migration and map them to catalog entries. Do not introduce a second
npm package or an `eser/directives` import.

### One topic, two reading paths

Keep the authored skills under `.agents/skills/`. Generate the bundled
catalog from those sources and the referenced public documents. Each record
has a stable slug, title, summary, topic, source links, available views,
installation dependencies, file digests and the package version. Model the
audience per section as shared, human or agent. Keep machine metadata out
of the prose. For example, the documentation skill could contain these files.

```text
documentation-conventions/
  SKILL.md                 # Agent instructions and links to references
  references/
    guide.md               # Human introduction and a worked example
    prose.md               # Shared rules and reasons
    readmes.md             # Shared examples
```

A human guide starts with a decision, its rationale and an example. The agent
entry gives a trigger, concrete actions and checks. Both point to the same
normative text. If a guide is absent, show the shared material and identify
the fallback. The agent view always exposes the actual installable instructions.
A JSON response can carry either view. Output format and audience are independent.

For example, a person reading `documentation-conventions` sees why a runnable
example matters and can inspect a sample README. An agent gets the checklist
for checking that example against the published API. Both can open the
[same README rules](../../.agents/skills/documentation-conventions/references/readmes.md).

Seed the catalog with every current skill, including `workflow-practices`
and `documentation-conventions`. Add `code-of-conduct`, `technical-practices`,
`contributing` and `open-source`. Keep the full conduct text, reporting
instructions, attribution and license together. A project installing the skill
does not adopt Eser's policy or reporting address as its own. Ground the
open-source guide in published contribution practices and obtain Eser's
review for personal views beyond those sources.

### CLI contract

The following examples show the intended interaction.

```sh
npx eser skills list
npx eser skills read
npx eser skills read open-source
npx eser skills read code-of-conduct --view human
npx eser skills read workflow-practices --view agent --json
npx eser skills install
npx eser skills install workflow-practices documentation-conventions --dry-run
npx eser skills install workflow-practices documentation-conventions --yes --json
```

- `list` groups titles and summaries by topic and shows slugs, views and
  install status. `--json` returns versioned records in stable order.
- `read` opens a searchable single-choice picker in a terminal. A slug skips
  the picker. The default view is human. Support `--view human|agent|all`.
  Render Markdown in a terminal and preserve plain Markdown when piped.
  List and read use the bundled snapshot without installing files or running
  scripts. In noninteractive mode a missing slug returns usage and a nonzero
  status. Unknown slugs suggest close matches.
- `install` opens a searchable multi-select picker with descriptions. Preview
  selected skills, required references, dependencies, destinations and
  conflicts before confirmation. Support named selections for automation.
  Without a terminal require explicit slugs and either `--dry-run` or `--yes`.
  Cancellation leaves the project unchanged. With `--json`, suppress all
  prompts and keep diagnostics out of stdout.

### Portable installation and extension

Use project-local `.agents/skills/<slug>/SKILL.md` plus referenced files by
default. Follow the Agent Skills format and the interactive selection model
of `skills add`. Install from the bundled version without fetching or running
another CLI. Repository-specific commands and local paths must stay in
project guidance or be explicitly identified as examples.

Resolve dependencies before writing. Reject paths outside the project,
symlink escapes, collisions and unreviewed overwrites. Skip identical files.
Show local edits as conflicts even with `--yes`. Track source version and
digests, stage changes, and roll back on failure. Never execute installed
scripts or edit global agent settings. Verify the resulting tree with a
compatible skill reader in an otherwise empty project.

Expose catalog lookup, view selection, install planning and application
through `eser/skills`. Keep contracts in `business/catalog` and
`business/installation`. Supply the bundled source, terminal, renderer and
filesystem as explicit adapters. A consumer can supply its own catalog or
renderer through public imports. Use the same fixtures for Go CLI and
TypeScript API behavior. The CLI works with the pinned snapshot both through
npm and as a standalone binary.

### Relationship to the digital interface

[ADR 0010](0010-eser-as-a-digital-interface.md) can refer to catalog slugs
from public approach records. Keep installation pinned to the package even
when a live article changes. Include only reviewed public content. Documents
and planning can proceed now. Persona implementation remains behind TASK-341.

## Consequences

A reader can inspect a rule without granting an agent new instructions.
Maintainers must check links, audience coverage, frontmatter, dependency
closure, attribution and packaged size. The release test must compare what
`read --view agent` returns with what a clean installation writes. Changes
to the bundled snapshot ship with the shared package version.

## Links

- [Agent Skills specification](https://agentskills.io/specification)
- [Skills CLI](https://github.com/vercel-labs/skills)
- [Code of Conduct](../../pkg/@eserstack/directives/01-social.md)
- [Technical directives](../../pkg/@eserstack/directives/02-technical.md)
- [Contributing](../../pkg/@eserstack/directives/03-contributing.md)
