# Adding an integration

An **integration** teaches the installed context how to take advantage of an
external tool — a code index, an agent plugin, an MCP server — that lives outside
this system.

## The boundary

Installing an integration **never runs a third-party installer as a side effect.**
It writes files: a guidance doc, generated `setup.sh` / `setup.ps1`, and a
manifest entry.

Running them is a separate, explicit step — either the user runs the script, or
they run `aictx setup <id>`, which prints every command and asks before executing
anything. Ticking a checkbox in a wizard is not consent to modify a machine.

Two further limits fall out of that:

- **Only shell steps are automated.** A plugin-marketplace command is typed into
  an AI tool, not a shell. The scripts print those and stop; pretending otherwise
  would produce a script that silently does half a job.
- **No `curl … | sh`.** Where a vendor offers both a piped remote installer and a
  package-manager command, the script uses the package manager. A generated file
  committed into someone's repository should not fetch and execute code nobody
  reviewed. `loadRegistry` rejects such a command outright; document the piped
  form in `INTEGRATION.md` as an option the user can choose.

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

`setup.sh` and `setup.ps1` are **generated** from `integration.json` at install
time — do not check them in. The registry rejects a folder that contains them,
because two sources for the same commands is exactly how the printed output and
the script drift apart.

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
  "setup": {
    "shell": [
      { "run": "npm i -g @owner/tool", "description": "Install the CLI globally" }
    ],
    "manual": [
      { "context": "Claude Code", "commands": ["/plugin install tool@tool"] }
    ]
  }
}
```

| Field | Required | Notes |
|---|---|---|
| `id` | yes | kebab-case, equals the folder name, permanent |
| `homepage` | yes | must be `https://` — the user needs somewhere to verify what they are about to install |
| `provides` | yes | at least one capability tag |
| `detect.paths` | no | project-relative markers; **any** hit counts |
| `setup.shell` | — | commands that run in a terminal; become the generated scripts |
| `setup.manual` | — | steps typed into an AI tool; only ever printed |

At least one of `setup.shell` / `setup.manual` must be present, or the user has
no way to install the tool.

### Shell steps must be safe to re-run

They land in a script people will run more than once. Prefer idempotent commands
(`npm i -g` is), and give each one a `description` — it is echoed before the
command runs, so the user sees what is about to happen rather than a bare line
of shell.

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

## Starting from the upstream README

Writing the definition above by hand is the reason only two integrations shipped
for a year. `aictx add` does the mechanical half:

```bash
npx aictx add colbymchenry/codegraph
```

It fetches the README from `raw.githubusercontent.com/<owner>/<repo>/HEAD/`,
extracts what looks like installation, and writes a definition into the *project*
at `.ai-context/sources/integrations/<id>/` — not into `content/`. From there the
registry picks it up like any other folder.

### What gets promoted, and what does not

| Outcome | What lands there |
|---|---|
| `setup.shell` | Cross-platform package managers (`npm i -g`, `pip install`, `cargo install`, …) plus follow-up commands run by a binary one of them installed |
| `setup.manual` | Lines starting with `/` — slash commands typed into an AI tool |
| Candidates | Platform-specific managers (`brew`, `winget`), a second way to install a package already installed, usage examples containing `<placeholders>` |
| Refused | Anything piping a remote script into a shell. Recorded with the reason; never promoted, by any flag |

Everything else in a shell fence is dropped: `git clone`, `cd`, `npm install` with
no package, `npm test`, and — in a `console` fence — any line without a prompt,
because those are program output.

### The result is a draft, and says so

```json
{
  "provides": ["unclassified"],
  "origin": { "kind": "readme", "url": "…", "fetchedAt": "…", "reviewed": false }
}
```

`provides` is deliberately not guessed. Workflows dispatch on capability, so
inventing a tag from a README's marketing copy would make workflows start using a
tool nobody classified. `unclassified` makes the integration inert until somebody
decides what it is actually for — which is the honest default, and the first item
in the generated `REVIEW.md`.

While `reviewed` is `false`, the generated `INTEGRATION.md` carries a draft
notice and the CLI warns on every install.

### Promoting one into `content/`

When a project-local integration turns out to be generally useful, move it here:
copy `integration.json` into `content/integrations/<id>/`, drop `origin`, replace
`provides` with real tags, and **write `INTEGRATION.md` by hand** — the shipped
integrations require one, and "when not to trust it" is the section a generator
cannot produce.

## Checklist

- [ ] `integration.json` with `id` matching the folder, https `homepage`, and at least one `provides` tag
- [ ] Capability tags reuse existing names where they fit
- [ ] `detect.paths` contains only markers you have confirmed
- [ ] `setup.shell` commands quoted verbatim from upstream, idempotent, no remote pipes
- [ ] Steps that are typed into an AI tool are in `setup.manual`, not `setup.shell`
- [ ] No `setup.sh` / `setup.ps1` checked in — they are generated
- [ ] `INTEGRATION.md` has "when not to trust it" and an overlap section
- [ ] No vendor content copied in
- [ ] `npm test` passes
- [ ] Installed into a scratch project and re-run for idempotency

Discovery is folder-driven — no registration step.
