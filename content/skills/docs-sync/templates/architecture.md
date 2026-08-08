---
title: <file name without extension>
kind: architecture
source: <project-relative/path/to/file.ts>
summary: <one sentence — this is the index card text, so make it say what the file does>
related: <comma-separated source paths>
---

# `<path/to/file.ts>`

## Purpose

<Two or three sentences. What this file is responsible for.>

## Why it exists as its own file

<What would go wrong if its contents were merged into a neighbour. If there is no
good answer, say so — that is a real finding about the codebase, not a paragraph
to invent.>

## Position in the system

```
<caller> → <this file> → <callee>
```

<Which layer it belongs to and what that layer is allowed to depend on.>

## Key design decisions

### <Decision>

<What was chosen, and why. If the reasoning is already in a code comment, cite it
rather than paraphrasing it differently — two wordings of one rule drift apart.>

## Invariants

<What must stay true. These are what a future change is most likely to break.>

- <Invariant, and what breaks if it stops holding.>

## Related files

- [`<path>`](<relative/link.architecture.md>) — <the relationship, one sentence>

## Pages

- [Functions](<file>.functions.md)
- [Usage](<file>.usage.md)
