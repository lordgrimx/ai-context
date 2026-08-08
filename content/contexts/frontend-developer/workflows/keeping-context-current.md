# Workflow: keeping the context current

A context folder that describes the project as it was six months ago is worse
than no context folder, because agents act on it confidently.

## When to update what

| You did this | Update this |
|---|---|
| Added a top-level folder, changed the layout | `architecture/architecture.md` |
| Introduced or replaced a library that shapes the code | `architecture/` **and** a new decision |
| Chose between real alternatives, expensive to reverse | `decisions/decisions.md` |
| Changed where a kind of file belongs | `architecture/` |
| Changed the build, test or lint commands | `verification/verification.md` |
| Established a convention worth enforcing | `rules/` |
| Changed a file's exports, signatures or return shapes | its `docs-sync/` pages, if the `docs-sync` skill is installed |
| Retired a pattern that used to be standard | Supersede the decision; note it under "Known rough edges" |

## When *not* to update

Most changes need no update at all. Adding a component, fixing a bug, adjusting
styling, or writing a test does not change how the system works — it is an
instance of the system working.

If you find yourself adding a paragraph after every task, the entries are too
granular and nobody will read them.

## How to update

**Edit the layer that owns the information.** Structure goes in `architecture/`,
rationale in `decisions/`, constraints in `rules/`. If the same sentence would fit
in two files, it belongs in exactly one and the other should link to it.
Duplicated context drifts apart and then contradicts itself, which is worse than
either copy alone.

**Decisions are appended and superseded, never rewritten.** The history is the
reason future sessions trust the file.

**Keep it short.** Every line here is read at the start of many sessions. A
context file that grows without pruning stops being read.

**Say what you changed.** When you update a context file as part of a task,
mention it in your summary. Silent edits to the source of truth are exactly as
alarming as they sound.

## Reviewing

Treat these files as code: review context changes in the same pull request as the
change they describe. A context update that lands separately, later, usually
never lands.
