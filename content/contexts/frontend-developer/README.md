# Frontend Developer context

Domain context for frontend work. Installed by `npx aictx`.

Agents should start at [`context.md`](context.md) — this README is for humans.

## What to do after installing

This context ships as a working skeleton. Two of its layers are placeholders
because they describe *your* project, which the CLI cannot know:

1. **Fill in `architecture/architecture.md`.** Walk your `src/` tree and write
   down what is actually there: folder layout, where shared components live, how
   state is held, how data reaches the UI. An agent will treat this file as
   ground truth, so wrong entries are worse than missing ones.
2. **Fill in `decisions/decisions.md`.** Start with the three or four choices you
   are most tired of re-explaining. Use `decisions/TEMPLATE.md`.

The other layers — `rules/`, `workflows/`, `verification/` — are usable
immediately, though `verification/verification.md` needs your actual commands.

A fast way to do step 1 and 2: point an agent at the project and ask it to draft
both files, then correct what it got wrong. Reviewing a draft is much cheaper
than writing from scratch, and the corrections are the valuable part.

## Keeping it honest

The single biggest risk with a context folder is drift: it describes the project
as it was six months ago, and agents confidently act on stale information. Treat
these files as code — review them in the same pull request that changes the thing
they describe. `workflows/keeping-context-current.md` covers when to update what.

## Layout

```
frontend-developer/
├── context.md                          entry point, read first
├── architecture/architecture.md        how the system works        (fill in)
├── decisions/decisions.md              why it works that way       (fill in)
├── decisions/TEMPLATE.md               format for a new decision
├── rules/                              hard constraints
├── workflows/                          order of operations
└── verification/verification.md        how to prove nothing broke  (adjust)
```
