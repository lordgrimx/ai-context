# @sabrialperenkaya/ai-context

Install skills, domain contexts and external-tool integrations into a project,
and wire them up for whichever AI coding tools that project uses.

*[Türkçe README →](README.tr.md)*

```bash
npx @sabrialperenkaya/ai-context
```

That starts a wizard: pick skills, contexts, integrations and tools, done.

To run the unreleased `main` instead, npm can install straight from the repo —
`prepare` builds it for you:

```bash
npx github:lordgrimx/ai-context
```

## What problem this solves

An agent starting a session in your repository knows nothing about it. It
re-derives the architecture from whichever files it happens to open, guesses at
conventions, rebuilds things that already exist, and fixes one screen by breaking
another that shared a component.

The usual response is a long `CLAUDE.md` that nobody maintains, copy-pasted into
a second file for the next tool, then a third.

This project makes that content a managed artifact: authored once, versioned,
installed into a project, and rendered into every tool's native format from a
single source of truth.

**It is not a file copier.** Copying files is the last stage of the pipeline, not
the point of it.

## The four concepts

| | What it is | Example |
|---|---|---|
| **Skill** | One reusable capability. Project-independent. | `coach` — surface the decision before writing the code |
| **Context manager** | Everything needed to work in one domain: architecture, decisions, rules, workflows, verification | `frontend-developer` |
| **Integration** | How to take advantage of an external tool that is set up here | `codegraph`, `ponytail` |
| **Adapter** | How one AI tool wants to be configured | `claude-code`, `codex`, `cursor`, `gemini-cli` |

A skill governs *how* an agent behaves anywhere. A context governs what it needs
to know *here*. An integration governs what it can delegate. An adapter is
delivery.

## What lands in your project

```
.ai-context/                       canonical content — one copy, tool-neutral
├── manifest.json                  what is installed, where, at which version
├── skills/coach/SKILL.md
├── integrations/<id>/INTEGRATION.md
└── contexts/frontend-developer/
    ├── context.md                 entry point
    ├── architecture/              how the system works        ← fill in
    ├── decisions/                 why it works that way       ← fill in
    ├── rules/                     hard constraints
    ├── workflows/                 order of operations, impact analysis
    └── verification/              how to prove nothing broke  ← adjust

.claude/skills/…    CLAUDE.md    AGENTS.md    .cursor/rules/…    GEMINI.md
```

Tool files are thin pointers into `.ai-context/`. Bodies exist once, so adding a
fifth tool duplicates nothing and there is one place to edit.

Shared documents like `AGENTS.md` are edited only between
`<!-- ai-context:start -->` markers — your own notes are preserved.

## Integrations

Two ship today:

**[CodeGraph](https://github.com/colbymchenry/codegraph)** — a pre-indexed code
knowledge graph over MCP. Answers *"what actually uses this?"* in one call. That
is the exact question impact analysis depends on, and the one grep answers
badly — it misses re-exports, aliased imports and dynamic access.

```bash
npm i -g @colbymchenry/codegraph && codegraph install && codegraph init
```

**[Ponytail](https://github.com/dietrichgebert/ponytail)** — a plugin that holds
agents to a "lazy senior developer" decision ladder so they write the minimum
code that works.

```
/plugin marketplace add DietrichGebert/ponytail
/plugin install ponytail@ponytail
```

### Installing them

Selecting an integration writes three things: the guidance an agent needs to use
the tool well (including when *not* to trust it), and a generated `setup.sh` /
`setup.ps1` holding the vendor's own commands.

Nothing runs during install. To actually install the tool:

```bash
npx aictx setup codegraph          # prints every command, asks, then runs
sh .ai-context/integrations/codegraph/setup.sh   # or run the script yourself
```

Two limits are deliberate. **Only shell steps are automated** — Ponytail's
`/plugin install` is typed into your AI tool, not a shell, so the script prints
it rather than pretending it can run it. And **the scripts never pipe a remote
installer into a shell**; where a vendor offers both, the package-manager command
is used. A file generated into your repository should not fetch and execute code
nobody reviewed.

Detection is read-only and project-local, so "not found" means "no marker here",
never "not installed".

Workflows depend on a **capability** (`code-search`), not on a product. If no
tool providing it is installed, the manual procedure in the workflow is still the
contract; if one is, it is used instead. That is what makes future integrations
drop-in.

Where an integration overlaps with an installed skill, its doc says which wins.
Ponytail owns *how much code to write*; `coach` keeps *surface the decision and
explain it*. Two authorities repeating each other is how both get ignored.

## Safe to run twice

Every written file is hashed in the manifest.

- unchanged file → skipped silently
- upstream changed, you did not touch it → updated
- **you edited it** → never overwritten without asking (`--force` to override)
- no longer part of your selection → removed, unless you edited it

`install` adds to what you already have; it does not replace it.

## Commands

```bash
npx @sabrialperenkaya/ai-context                 # wizard
npx aictx install --context frontend-developer --integration codegraph --target claude-code
npx aictx update                                 # re-render at current versions
npx aictx update --dry-run                       # preview, write nothing
npx aictx setup codegraph                        # run its install commands, after confirming
npx aictx remove coach --target cursor
npx aictx list                                   # catalogue + what this project has
npx aictx docs                                   # rebuild docs-sync/index.html + coverage report
npx aictx docs --check                           # fail if documentation is stale
```

Flags: `--skill`, `--context`, `--integration`, `--target` (repeatable), `--cwd`,
`--force`, `--dry-run`, `--verbose`, `--yes`.

## After installing

`architecture/` and `decisions/` ship as **placeholders** — the CLI cannot know
your project, and a confidently wrong architecture file is worse than none.

Fastest path: point an agent at the repository and ask it to draft both files,
then correct what it got wrong. Reviewing a draft is far cheaper than writing one,
and the corrections are the valuable part. With CodeGraph installed, that draft
is much better, because the agent can explore rather than guess.

Commit `.ai-context/` — that is the point. Review changes to it like code.

## Extending

| Task | Read |
|---|---|
| Add a skill | [docs/skill-development.md](docs/skill-development.md) |
| Add a context manager | [docs/context-development.md](docs/context-development.md) |
| Add an external tool integration | [docs/integration-development.md](docs/integration-development.md) |
| Add an AI tool | [docs/adapter-development.md](docs/adapter-development.md) |
| Understand install / update / remove | [docs/installation.md](docs/installation.md) |
| Document the code (`/docs-sync`) | [docs/documentation-system.md](docs/documentation-system.md) |

Turkish translations of all five live in [docs/tr/](docs/tr/). Content under
`content/` stays English on purpose — its reader is an agent, and these tools
follow English instructions more reliably.

Skills, contexts and integrations are discovered from folders — there is no
central list to register them in. Only adapters have one, because the wizard
needs a display order.

## Repository layout

```
content/            data: what gets installed
├── skills/<id>/
├── contexts/<id>/
└── integrations/<id>/

src/core/           registry, plan, installer, manifest, detection — knows no AI tool
src/adapters/       one file per AI tool — knows only its own tool
src/cli/            wizard and commands — knows no file formats
docs/               how to extend each of the above
test/               node:test
```

The dependency direction is one-way: `cli → core → (types)` and
`adapters → core/types`. Core never imports an adapter's specifics, so adding a
tool cannot break installation.

## Development

```bash
npm install
npm run build       # tsc → dist/
npm test            # node:test, no test framework dependency
npm run typecheck
npm run dev -- list # run the CLI from source
```

Node 20.11+. One runtime dependency (`@clack/prompts`, for the wizard).

Try a change end to end against a scratch project:

```bash
node dist/cli/index.js install --context frontend-developer --target claude-code --cwd /tmp/scratch --yes
```

## Releasing

npm and GitHub are kept in sync by `npm version`, which bumps `package.json`,
commits, and creates a matching git tag in one step:

```bash
npm test && npm run build
npm version patch        # or minor / major — commits and tags
git push --follow-tags
npm publish
```

Publish *after* pushing, so a version that exists on npm always exists on GitHub.
`prepare` rebuilds `dist/` on both publish and git installs, so there is no
separate build step to forget.

## Design decisions

Recorded here because they are the ones most likely to be re-litigated:

**Canonical content plus thin pointers, not per-tool copies.** N copies drift. One
copy plus five 10-line stubs does not, and `.ai-context/` stays the single source
of truth.

**Manifest hashes rather than timestamps.** Timestamps say a file changed;
hashes say *whether it changed from what we wrote*, which is the only question
that distinguishes "upstream moved" from "the user edited it".

**Installing an integration writes files; running them is a separate step.**
Ticking a checkbox in a wizard is not consent to modify a machine, so `aictx
setup` prints every command and asks first. Generated scripts never pipe a remote
installer into a shell.

**Workflows depend on capabilities, not products.** A future code index replaces
CodeGraph without editing a workflow.

**Removal is install with a smaller selection.** No separate delete logic means
no second code path to fall out of sync.

**Adapters are pure functions.** No clock, no filesystem. Impurity would make
every file look edited on every run.

**Folder-driven discovery.** A central list of skills is a list someone forgets
to update.

## Credits

The integrations describe third-party tools built by their own authors:
[CodeGraph](https://github.com/colbymchenry/codegraph) by Colby McHenry and
[Ponytail](https://github.com/dietrichgebert/ponytail) by Dietrich Gebert, both
MIT licensed. This project ships guidance for using them, not their code.

## License

MIT
