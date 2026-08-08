# Docs Sync

Maintain three human-facing documentation pages for every source file, and keep
them true.

The failure this prevents: a `docs/` folder that was accurate the week it was
written, then quietly became fiction. Stale documentation is worse than none,
because people act on it. So this skill is as much about *deleting and updating*
pages as writing them.

## When this applies

- Someone asks for documentation of a file, a module, or the codebase.
- You changed a source file's public surface — added, removed, renamed or
  re-signatured an exported function; changed what it returns; changed its
  dependencies.
- `npx aictx docs --check` reports drift.

## When this does NOT apply

- You changed only the inside of a function and nothing about how it is called.
  Re-documenting an unchanged contract is churn.
- Test files, generated files, type-only barrel files with no logic. Documenting
  `index.ts` re-exports produces pages nobody reads.
- The codebase is under 5 files and its README already explains it.

## The three pages

Every documented source file gets exactly three pages, mirroring the source tree
under `docs-sync/`:

```
src/core/installer.ts
  ↓
docs-sync/src/core/installer.architecture.md
docs-sync/src/core/installer.functions.md
docs-sync/src/core/installer.usage.md
```

Three, because they answer three different questions asked by three different
readers at three different moments. Merging them produces a page too long to
read and too shallow to be useful.

| Page | Question | Reader |
|---|---|---|
| `.architecture.md` | What is this file and why does it exist? | Someone meeting the module |
| `.functions.md` | How does each function work? | Someone about to change it |
| `.usage.md` | How do I call it? | Someone about to use it |

### Frontmatter (required on all three)

```markdown
---
title: installer
kind: architecture
source: src/core/installer.ts
summary: One sentence. Shown on the index card, so make it say what the file does.
related: src/core/plan.ts, src/core/manifest.ts
---
```

`title`, `kind` and `source` are required — the index cannot place a page without
them. `kind` is exactly one of `architecture`, `functions`, `usage`. `source` is
the project-relative path with forward slashes. `related` is a comma-separated
list of source paths, used to build the cross-links.

The parser is line-based `key: value`, not full YAML. No nesting, no anchors, no
multi-line values.

### 1. `<file>.architecture.md`

- **Purpose** — what this file is responsible for, in two or three sentences.
- **Why it exists as its own file** — what would go wrong if its contents were
  merged into a neighbour. If you cannot answer this, that is a finding worth
  reporting, not a paragraph to invent.
- **Position in the system** — what calls into it, what it calls out to, which
  layer it belongs to.
- **Key design decisions** — the non-obvious choices and their reasons. Read the
  code comments; if the reasoning is already written there, cite it rather than
  paraphrasing it differently.
- **Invariants** — what must stay true. These are what a future change is most
  likely to break.
- **Related files** — with a sentence each on the relationship, not a bare list.

### 2. `<file>.functions.md`

One section per exported function, then private ones that carry real logic.
Skip one-line wrappers; a section that says "returns `a + b`" is noise.

For each:

- **Signature** — in a fenced code block, copied from the source, not retyped.
- **Purpose** — what it does, in one or two sentences.
- **Why it is written this way** — the design choice inside the function. Often
  the most valuable line on the page.
- **Algorithm** — the steps, numbered. Include the branches and what each means.
- **Methods and APIs used** — notable calls it makes and why those.
- **Called from** — every call site you actually found, with file and line.
- **Used for** — what those callers are trying to achieve.
- **Dependencies** — imports it relies on, and any state or filesystem it
  touches. If it is pure, say so; that is useful.
- **Edge cases and failure modes** — what it does with empty input, missing
  files, or a failed call.

**Find the call sites, do not guess them.** Search for the symbol *and* the
import path — a re-export or an alias hides from a single search. If a
`code-search` integration is installed, use it. If you could not verify a call
site, write "not verified" rather than a plausible-looking file path.

### 3. `<file>.usage.md`

- **Import** — the exact import line.
- **Minimal example** — the smallest call that does something real, runnable as
  written.
- **Parameters** — a table: name, type, required, default, what it means.
- **Returns** — the shape, and what the caller is expected to do with it.
- **Realistic examples** — two or three, taken from actual call sites in this
  codebase, not invented.
- **Common mistakes** — misuse that typechecks but is wrong.
- **Gotchas** — ordering requirements, side effects, anything that must be
  called first.

Examples must be **real**. Copy them from call sites and simplify. An invented
example that does not compile is the fastest way to make the whole folder
untrusted.

## Rules

### Never document code you have not read

Open the file, in full. A page written from a filename and a guess is worse than
no page, because it looks researched.

### Do not restate the code in prose

`applyPlan` "loops over the plan and applies each file" is visible from the
source. Write why it applies them in that order, what happens when one fails,
and which caller depends on the order.

### Delete and update, do not only add

When a function is gone, remove its section. When a file is gone, delete its
three pages. `aictx docs --check` reports orphaned pages — treat that output as
a task list, not a warning to scroll past.

### Cross-link with relative paths

From `docs-sync/src/core/installer.functions.md`, a sibling module is
`../core/plan.architecture.md`. Link the *page*, not just the source file, so a
reader can keep reading. Also list the source path in `related` so the index
shows the relationship.

### Rebuild the index

`docs-sync/index.html` is generated. Never edit it by hand. After writing or
deleting pages:

```bash
npx aictx docs
```

It rebuilds the index and reports files with no pages, pages whose source is
gone, and pages missing one of the three kinds.

### One file at a time, all three pages

Do not write ten `architecture.md` files and leave `functions.md` for later.
An incomplete set is reported as incomplete, and half-documented modules are how
the folder loses credibility.

### Say what you did not do

If you documented 4 of 22 files, say so and name the remaining ones. Do not let a
partial pass read as a complete one.

## Verification

After a run:

```bash
npx aictx docs --check
```

Then confirm by hand, because the checker verifies structure and not truth:

- Open `docs-sync/index.html` and follow two or three links.
- Pick one `functions.md` section and check its signature against the source.
- Pick one `usage.md` example and confirm it would actually run.
- Check that one "called from" reference really contains the call.

You have applied this skill correctly if a developer who has never opened the
file could, from these three pages alone, call the module correctly and predict
what their change to it would break.
