# How installation works

What the CLI does, in order, and why it is safe to run twice.

## The pipeline

```
content/            registry        resolve         plan            apply
skills/*  ────────► validate  ────► dependencies ─► files to  ────► write / skip
contexts/*          metadata        + contexts     exist            + manifest
                                                       ▲
                                          adapters ────┘
```

| Stage | Code | Responsibility |
|---|---|---|
| Registry | [`core/registry.ts`](../src/core/registry.ts) | Discover and validate `content/`. Fails loudly on bad metadata. |
| Detect | [`core/detect.ts`](../src/core/detect.ts) | Read-only check for whether an integration's external tool is present here. Never installs anything. |
| Resolve | `resolveSelection` | Expand picks into skills required by other skills and by contexts. Detects cycles. |
| Plan | [`core/plan.ts`](../src/core/plan.ts) | Produce every file that should exist: canonical copies, then adapter entry points. Fully in memory. |
| Apply | [`core/installer.ts`](../src/core/installer.ts) | Compare against disk and the manifest, write what needs writing, prune what is orphaned. |
| Manifest | [`core/manifest.ts`](../src/core/manifest.ts) | Record what was installed and the hash of every byte written. |

The plan is materialised completely before anything touches the target project,
so a failure reading `content/` cannot leave a half-installed project.

## What lands in a project

```
.ai-context/                                 canonical, tool-neutral, one copy
├── manifest.json                            what is installed, where, at which version
├── README.md                                generated index for whoever opens this folder
├── skills/<id>/SKILL.md
├── contexts/<id>/
│   ├── ...
│   └── FILL-IN.md                        generated from context.json - the brief
├── integrations/<id>/
│   ├── INTEGRATION.md                    how to use an external tool set up here
│   ├── setup.sh                          generated from integration.json
│   └── setup.ps1                         same, for PowerShell
└── sources/integrations/<id>/               definitions this project added itself
    ├── integration.json                  the source of truth - edit this
    ├── README.source.md                  the upstream README the commands came from
    └── REVIEW.md                         what still needs checking

.claude/skills/<id>/SKILL.md                 generated pointer  (claude-code)
CLAUDE.md                                    managed block      (claude-code)
AGENTS.md                                    managed block      (codex, agents-md)
GEMINI.md                                    managed block      (gemini-cli)
.cursor/rules/*.mdc                          generated pointers (cursor)
```

Bodies live in exactly one place. Tool files point at them. Adding a sixth tool
duplicates nothing.

Everything above `sources/` is managed: hashed in the manifest, re-rendered by
`update`, deleted by `remove`. **`sources/` is not.** It holds definitions the
project authored, so pruning it would delete the user's own work — which is
exactly why it sits outside `integrations/` rather than inside it.

## Idempotency

Every file the CLI writes is recorded in the manifest with a SHA-256 of the exact
bytes written (for a managed block, of the block body). On the next run each file
falls into one of four cases:

| On disk | vs. manifest | vs. desired | Outcome |
|---|---|---|---|
| absent | — | — | **created** |
| present | matches | identical | **unchanged** — nothing written |
| present | matches | differs | **updated** — we wrote it, nobody touched it, upstream changed |
| present | differs | any | **conflict** — the user edited it |

Line endings are normalised before hashing, so a git `core.autocrlf` checkout
does not look like a hand edit.

### Conflicts

A file that differs from what the manifest says we wrote was edited by hand.

- interactive: prompt per file, defaulting to keep
- `--force`: overwrite
- non-interactive without `--force`: keep the user's version and warn

CI never destroys work just because nobody was there to answer.

## Adding vs. replacing

`install` **unions** the new picks with what the manifest already records.
Running the wizard again to add Cursor does not remove Claude Code.

`update` ignores any selection and re-renders exactly what the manifest records.
That is how a project picks up a new version of a skill it already has.

`remove` is expressed as "render the smaller selection". The prune step deletes
whatever the new plan no longer produces, so removal shares all of its logic with
install and cannot drift out of sync with it. Removing everything deletes the
manifest and `.ai-context/` too.

Pruning never deletes a file whose hash does not match — an edited file is left
in place and reported.

## The manifest

`.ai-context/manifest.json`:

```json
{
  "manifestVersion": 1,
  "cliVersion": "0.1.0",
  "updatedAt": "2026-01-01T00:00:00.000Z",
  "skills":       [{ "id": "coach", "version": "1.0.0" }],
  "contexts":     [{ "id": "frontend-developer", "version": "1.0.0" }],
  "integrations": [{ "id": "codegraph", "version": "1.0.0" }],
  "targets":      ["claude-code", "codex"],
  "files": [
    { "path": ".claude/skills/coach/SKILL.md", "hash": "sha256:...", "mode": "file", "owner": "adapter:claude-code" }
  ]
}
```

Commit it. It is what makes `update` and `remove` possible on another machine,
and what lets `list` tell you a skill has moved on since you installed it.

Keys are sorted and paths use POSIX separators so the file does not churn in diffs
or differ between Windows and macOS checkouts. A manifest written by a newer
`manifestVersion` is a hard error rather than something to guess at.

## Commands

```bash
npx aictx                                        # wizard
npx aictx install --skill coach --integration codegraph --target codex
npx aictx add owner/repo                         # read its README, add it as an integration
npx aictx update --dry-run                       # what would change
npx aictx setup codegraph                        # run its install commands, after confirming
npx aictx remove coach --target cursor
npx aictx list                                   # catalogue + what this project has
```

Flags: `--skill`, `--context`, `--integration`, `--target` (all repeatable), `--id`,
`--cwd`, `--force`, `--dry-run`, `--verbose`, `--yes`.

`add` is the only command that touches the network, and it only ever reads: one
GET to `raw.githubusercontent.com`. It writes a definition and installs it; it
does not run the commands it found. `--force` there means "re-read the README and
discard the current definition", which is the one case where a second `add` is
destructive — without it, an existing definition is kept.

`--dry-run` runs the entire pipeline and reports outcomes without writing —
including the conflict detection, so it is a safe way to preview an update.

Set `AICTX_DEBUG=1` to get stack traces on failure.
