---
title: managed-block
kind: architecture
source: src/utils/managed-block.ts
summary: Owns only the marked region of a shared instruction file, so hand-written content around it survives every install, update and removal.
related: src/core/installer.ts, src/adapters/agents-md.ts, src/adapters/claude-code.ts
---

# `src/utils/managed-block.ts`

## Purpose

Insert, read and remove a delimited region inside a file that this CLI does not
own. `AGENTS.md`, `CLAUDE.md` and `GEMINI.md` already contain a project's own
notes; this module is what lets the installer write into them without destroying
that.

Everything between `<!-- ai-context:start -->` and `<!-- ai-context:end -->` is
ours. Everything outside is the user's, byte for byte.

## Why it exists as its own file

The alternative is inlining the regex into the installer. That fails for two
reasons.

First, the markers are a **format**, not an implementation detail: they appear in
generated output, in documentation, and in files users read. A format needs one
definition, exported by name, so that a change to it is a single edit rather than
a search for string literals.

Second, this is the one piece of the write path that is trivially testable in
isolation. The installer needs a filesystem and a manifest; this needs a string.
[`test/managed-block.test.ts`](../../../test/managed-block.test.ts) covers the
insert/replace/remove cycle without touching disk, which is why the tricky cases
— appending twice, removing when the block was the whole file — are covered at
all.

## Position in the system

```
adapters (mode: 'block')  →  installer.applyBlock  →  managed-block  →  disk
```

It sits at the bottom: it knows nothing about adapters, manifests or plans. It
takes a string and a body and returns a string. The installer decides *whether*
to write; this decides *what the file should look like*.

## Key design decisions

### Append when there is no block, replace when there is

`upsertBlock` never produces a second block. That single property is what makes
repeat installs safe on shared files — without it, running the CLI three times
would leave three copies of the same instructions in `AGENTS.md`.

### Removing the block can delete the file

`removeBlock` returns `null` when nothing but the block remained. The caller
reads that as "delete the file entirely", which is why uninstalling from a
project that had no `CLAUDE.md` before leaves no `CLAUDE.md` after. A file
containing only whitespace would otherwise linger forever, since nothing else
would ever clean it up.

### A regex, not a markdown parser

The block is found with one compiled pattern. A parser would understand the
surrounding markdown, which sounds better and is worse: it would reformat the
user's content on every write, and reformatting content we do not own is exactly
what this module exists to avoid.

## Invariants

- **A file contains at most one managed block.** `upsertBlock` replaces rather
  than appends when the pattern matches. Break this and shared files accumulate
  duplicates on every run.
- **Content outside the markers is never modified.** Not reformatted, not
  re-indented, not trailing-whitespace-trimmed beyond the single join point.
- **`extractBlock(upsertBlock(x, body)) === body.trimEnd()`.** The installer
  hashes the body it wrote and compares it against what it reads back; if these
  two functions disagree by even a newline, every file looks hand-edited on the
  next run and the user gets a conflict prompt for a file nobody touched.

## Related files

- [`src/core/installer.ts`](../core/installer.architecture.md) — the only caller;
  handles the hashing and the conflict decision around these three functions.
- [`src/adapters/agents-md.ts`](../adapters/agents-md.architecture.md) — produces
  the body that ends up inside the markers.

## Pages

- [Functions](managed-block.functions.md)
- [Usage](managed-block.usage.md)
