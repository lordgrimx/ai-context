# The `docs-sync` documentation system

Three human-facing pages per source file, plus a generated, searchable index.

Two halves that must not be confused:

| Half | What it is | Who produces it |
|---|---|---|
| The pages | Markdown under `docs-sync/`, mirroring the source tree | An agent, following the `docs-sync` skill |
| The index | `docs-sync/index.html` | `npx aictx docs` — **never** hand-edited |

## Why three pages

They answer three different questions asked by three different readers at three
different moments. Merging them produces a page too long to read and too shallow
to be useful.

| Page | Question | Reader |
|---|---|---|
| `<file>.architecture.md` | What is this file and why does it exist? | Meeting the module |
| `<file>.functions.md` | How does each function work? | About to change it |
| `<file>.usage.md` | How do I call it? | About to use it |

```
src/core/installer.ts
  ↓
docs-sync/src/core/installer.architecture.md
docs-sync/src/core/installer.functions.md
docs-sync/src/core/installer.usage.md
```

Mirroring the source tree means the doc for a file is derivable from its path, in
both directions. No index file to maintain, no naming convention to remember.

## Frontmatter

Every page starts with a flat `key: value` block:

```markdown
---
title: installer
kind: architecture
source: src/core/installer.ts
summary: One sentence. This is the index card text.
related: src/core/plan.ts, src/core/manifest.ts
---
```

`title`, `kind` and `source` are required — the index cannot place a page
without them. `kind` is exactly `architecture`, `functions` or `usage`.

Deliberately **not YAML**: the schema is four flat strings, and a YAML dependency
would invite nested structures that nothing reads. The parser is 20 lines in
[`core/docs-index.ts`](../src/core/docs-index.ts) and rejects anything else with
a message naming the file and the problem.

## The index

`npx aictx docs` scans `docs-sync/**/*.md`, reads the frontmatter, compares
against the source tree and writes `docs-sync/index.html`.

Self-contained by necessity: the page is opened over `file://`, where `fetch` is
blocked by every current browser. So the doc list — including the search text —
is embedded as JSON. Search covers **page bodies**, not just titles, because
people search for a term they remember seeing, not for the title of the page
that contains it. Each page's body is flattened, stripped of markdown
punctuation and capped at 6000 characters to bound the file size.

The output is deterministic — no timestamps. That is what lets `--check` detect
staleness by simply re-rendering and comparing.

### Why generate it rather than write it

An index written by hand is accurate until the second file is added. A generated
one cannot be wrong about what exists. More importantly, generating it is what
makes the **coverage report** possible, and that report is the real product:

| Reported | Meaning |
|---|---|
| Source files with no documentation | Nobody has documented these yet |
| Pages whose source is gone | Documentation for deleted code — delete it |
| Files missing some pages | A half-finished pass |
| Pages that could not be read | Broken frontmatter, with the reason |

A `docs/` folder nobody checks becomes fiction. This turns "we have docs" into a
claim a command can verify.

## Commands

```bash
npx aictx docs                 # rebuild the index, print the coverage report
npx aictx docs --check         # exit 1 if stale or incomplete; write nothing
npx aictx docs --dry-run       # show what would change
npx aictx docs --docs-root d   # docs live somewhere other than docs-sync/
npx aictx docs --source-root src --source-root lib
```

## Keeping it in sync

Update a file's pages when its **public surface** changes — an export added,
removed, renamed or re-signatured; a changed return shape; changed dependencies.

Do **not** update when only the inside of a function changed and nothing about
how it is called. Re-documenting an unchanged contract is churn, and churn is
what teaches people to stop reading the diff.

Three places enforce this:

1. [`AGENTS.md`](../AGENTS.md) tells an agent working in this repository to run
   `/docs-sync` after a public-surface change, and to run `npx aictx docs --check`
   before reporting a change done.
2. The `docs-sync` skill carries the format contract and the rule about deleting
   stale pages.
3. `--check` fails loudly, so it can go in CI:

   ```yaml
   - run: npx aictx docs --check
   ```

If you want it enforced locally rather than remembered, a `pre-commit` hook
running `npx aictx docs --check` is the smallest thing that works. This project
does not install one for you — a hook that starts failing commits is not
something to add to someone's machine without asking.

## Writing the pages

Use the `docs-sync` skill. In Claude Code that is `/docs-sync`; in other tools it
loads from its description. Its templates live in
`content/skills/docs-sync/templates/`.

The two rules that matter most, because they are what makes documentation
trustworthy rather than decorative:

**Never document code you have not read.** A page written from a filename looks
researched and is not.

**Do not restate the code.** "Loops over the plan and applies each file" is
visible from the source. Write why that order, what happens when one fails, and
which caller depends on it.
