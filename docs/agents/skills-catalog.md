# Author a skill for readers and agents

The public snapshot takes only reviewed Markdown from the skill directories
and named directives. Its version follows VERSION. A catalog record contains
a slug, title, summary, topic, source, dependencies, a map of relative file
names to SHA-256 digests and the human and agent text. A portable installation includes
SKILL.md and the references needed to act on it. Preserve the original
documents as the authority for policy and licensing. Keep local permissions,
credentials, private content and executable hooks outside the snapshot.

| Topic         | Slugs                                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------------------------- |
| Community     | open-source, code-of-conduct, contributing                                                                      |
| Design        | technical-practices, architecture-guidelines, design-principles                                                 |
| Development   | coding-practices, frontend-practices, go-practices, javascript-practices, security-practices, tooling-standards |
| Collaboration | workflow-practices, documentation-conventions, enrichment, handoff, eser-rules-manager, release-and-ci          |

The social, technical and contribution directives map to code-of-conduct,
technical-practices and contributing respectively. The open-source reading
path draws on the contribution guide. Retain links to those sources.

For example, a reader fixing a broken quickstart starts with an empty folder,
copies the first example and observes which import fails. An agent checks
the same example against the package's published entry points and reports
the first mismatch. Both consult the shared README reference in
documentation-conventions.

Use a human introduction with a concrete decision and an example, plus
the shared references. Use SKILL.md for agent instructions. A missing
introduction falls back to the shared text with an explicit label. The all
view includes both. JSON wraps the selected text with its slug, audience
and version. Neither format changes the installation. Validate each
dependency and relative link before distributing a snapshot.

## Read from a program

```ts
import * as skills from "eser/skills";

const source: skills.Source = skills.bundled;
const title: skills.Renderer = (skill) => skill.title;
const heading = skills.read(source(), "open-source", "human", title);
const agent = skills.read(source(), "workflow-practices", "agent");
```

Use `skills.plan(catalog, slugs, skills.project(directory))` to inspect the
dependency closure. Call `skills.apply` with the same arguments after review.
The installer refuses conflicts and records content digests in `.eser.json`.
