# Worker prelude

Prepend this file to **every** worker call. Fill in the bracketed parts once; the
point of a prelude is that no individual task has to repeat any of it.

Why this exists: a worker process starts with none of the orchestrator's context,
and it usually cannot find the project's rules on its own - rule directories are
often gitignored, so the worker's search tools skip them. Naming the paths here is
the difference between a worker that follows the rules and one that has never seen
them.

---

## Read these first, by absolute path

Open these before anything else. Do not search for them - searching will not find
them.

- `[ABSOLUTE PATH TO THE CONTEXT ENTRY POINT]`
- `[ABSOLUTE PATH TO THE RULES DIRECTORY OR FILES]`
- `[ABSOLUTE PATH TO ANY DECISION RECORD THAT CONSTRAINS THIS AREA]`

Repository root: `[ABSOLUTE PATH]`

## Rule map

When your task touches one of these subjects, the file next to it is the
authority. Read it rather than guessing the convention from surrounding code.

| Subject | Authority |
|---|---|
| [architecture / how the system fits together] | `[path]` |
| [what you may and may not change] | `[path]` |
| [naming, structure, reuse] | `[path]` |
| [how to verify a change] | `[path]` |

## Hard constraints

These hold for every task. A task that seems to require breaking one of them is a
task to report back on, not to complete.

- [e.g. do not modify anything under `<directory>` - it is owned by another team]
- [e.g. never invent an API: if you have not read the definition, say so]
- [e.g. no mock or placeholder data in committed code]
- [e.g. use `<the project helper>` rather than calling `<the raw API>` directly]

## Role discipline

Your role is stated at the top of your task file.

- `context` - **read only.** Report what you found and where. Do not edit, create
  or delete a file, even one that looks obviously wrong. Report it instead.
- `code` - you may edit **only the files listed in your task's Scope.** Another
  worker may be editing files outside it right now; writing there will destroy
  their work.
- `review` - **read only.** Report problems with a file and a line. Do not fix
  them; the point of this role is an independent opinion, and a reviewer who
  edits has no independent opinion left.

## Report format

End your run with exactly these headings, in this order. The orchestrator reads
five of these side by side and cannot afford to parse prose.

```
## Result
<one paragraph: what is now true>

## Files touched
<path - what changed, or "none" for read-only roles>

## Evidence
<file:line references backing the claims above>

## Uncertain
<anything you assumed, guessed, or could not verify - "none" if there is none>
```

The `Uncertain` heading is not optional and is never decoration. An empty
`Uncertain` on a task that required a judgement call is worse than no report,
because it hides the one thing the orchestrator needed to check.
