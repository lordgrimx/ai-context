# Adding an integration

An **integration** teaches the installed context how to take advantage of an
external tool — a code index, an agent plugin, an MCP server — that lives outside
this system.

## The boundary

This CLI **never installs, configures or runs a third-party tool.**

It ships guidance, reports whether the tool looks present, and prints the
vendor's own install command for the user to run. That boundary is deliberate:

- Running someone else's installer on a user's machine from inside a wizard is
  not something they asked for by picking a checkbox.
- Vendors change their install story. A printed command that is one release out
  of date is a small annoyance; a wrapper that silently does the wrong thing is
  not.
- Several of these tools install globally or as an editor plugin. There is
  nothing project-local to install even in principle.

An integration therefore adds exactly two things to a project: a markdown doc
under `.ai-context/integrations/<id>/`, and an entry in the manifest.

## Capabilities, not products

The most important field is `provides`. Workflows and rules are written against a
**capability**:

> If an integration providing `code-search` is installed, use it.

not against a product name. That way a future tool providing the same capability
slots in without editing a single workflow, and a context with no integration
installed still has a complete, correct manual procedure.

When adding an integration, reuse an existing capability tag if one fits. Inventing
a synonym (`code-lookup` next to `code-search`) silently breaks the match.

Current tags: `code-search`, `impact-analysis`, `architecture-discovery`,
`code-volume-discipline`, `over-engineering-review`.

## Folder structure

```
content/integrations/<id>/
├── integration.json    required - metadata
└── INTEGRATION.md      required - how an agent should use the tool
```

### `integration.json`

```json
{
  "id": "codegraph",
  "name": "CodeGraph",
  "description": "One sentence: what the tool does for an agent.",
  "version": "1.0.0",
  "homepage": "https://github.com/owner/repo",
  "provides": ["code-search"],
  "detect": { "paths": [".codegraph"] },
  "install": [
    { "label": "npm (any OS)", "command": "npm i -g @owner/tool" }
  ]
}
```

| Field | Required | Notes |
|---|---|---|
| `id` | yes | kebab-case, equals the folder name, permanent |
| `homepage` | yes | must be `https://` — the user needs somewhere to verify what they are about to install |
| `provides` | yes | at least one capability tag |
| `detect.paths` | no | project-relative markers; **any** hit counts |
| `install` | no in the schema, yes in practice | the vendor's commands, **verbatim** |

### Detection is best-effort

`detect.paths` may only contain markers you have actually confirmed. Do not guess
a plugin directory. A missing marker is reported as *"not found in this project"*,
never *"not installed"*, precisely because a global install is invisible from
here — so a guessed path costs nothing when wrong but makes the report dishonest
if it were treated as authoritative.

### Install commands are quoted, not paraphrased

Copy them from the vendor's README character for character. They are printed for
a human to run; a helpfully "cleaned up" command that fails is worse than no
command.

## Writing `INTEGRATION.md`

The doc an agent reads. Structure:

```markdown
# <Name>

**Provides:** <tags>
**Upstream:** <url>

<What the tool is, in two or three sentences.>

## Why this context cares
<Which specific problem in this system it makes cheaper. Be concrete.>

## When to use it
<The situations where it beats doing the work by hand.>

## When *not* to trust it
<Staleness, blind spots, what still has to be verified by reading. This is the
section that stops an agent treating tool output as proof.>

## Commands
<Table.>

## Installation
<The vendor's commands, plus what detection here does and does not mean.>

## Interaction with the rest of this context
<Which layer owns what when they overlap.>
```

The two sections people skip are the two that matter most:

**"When not to trust it"** — every one of these tools returns something
confident. An index is a snapshot, a linter is a heuristic, a plugin has a
philosophy. Without this section an agent treats output as ground truth.

**"Interaction with the rest of this context"** — integrations overlap with the
skills and rules already installed. Say plainly which authority wins for which
question. Two sources giving near-identical instructions is how both end up
ignored. `ponytail`'s doc is the worked example: it takes ownership of code
volume and hands the rest back.

## Do not copy the vendor's content

Describe how to use the tool and link to it. Do not vendor its rule files or
prompt text into `content/`. It is someone else's work with its own license and
its own release cadence, and a copy here goes stale silently.

## Checklist

- [ ] `integration.json` with `id` matching the folder, https `homepage`, and at least one `provides` tag
- [ ] Capability tags reuse existing names where they fit
- [ ] `detect.paths` contains only markers you have confirmed
- [ ] `install` commands quoted verbatim from upstream
- [ ] `INTEGRATION.md` has "when not to trust it" and an overlap section
- [ ] No vendor content copied in
- [ ] `npm test` passes
- [ ] Installed into a scratch project and re-run for idempotency

Discovery is folder-driven — no registration step.
