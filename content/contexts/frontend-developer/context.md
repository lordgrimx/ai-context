# Frontend Developer context

**Read this file first.** It is the entry point for all frontend work in this
project. Everything else in this folder is reached from here.

## What this context is for

A new agent session starts with no memory of this project. Without a context it
re-derives the architecture from whatever files it happens to open, guesses at
conventions, and rebuilds things that already exist. This folder is the shortcut:
it holds what a competent teammate would have told you in the first ten minutes.

## Layers

| Layer | Question it answers | Read it when |
|---|---|---|
| [`architecture/`](architecture/architecture.md) | How does the system work *now*? | Before designing anything |
| [`decisions/`](decisions/decisions.md) | Why does it work that way? | Before changing an approach |
| [`rules/`](rules/) | What must I do / not do? | Before and during every change |
| [`workflows/`](workflows/) | In what order do I work? | At the start of a task |
| [`verification/`](verification/verification.md) | How do I know I did not break anything? | Before reporting done |

Each layer owns its information exclusively. If you are about to write a rule
into `architecture.md`, it belongs in `rules/`. If you are about to explain a
rationale inside a rule, it belongs in `decisions/`.

## Skills

This context assumes the [`coach`](../../skills/coach/SKILL.md) skill is
installed. It governs *how* you communicate; this context governs *what* you
need to know.

## Integrations

If `../../integrations/` exists, read it before starting. Each file describes an
external tool that is set up for this project, what capability it provides, and —
importantly — when not to trust it.

The layers below are written against **capabilities**, not products: a workflow
asks for `code-search`, and whichever installed tool provides it is the one to
use. When none is installed, the manual procedure in the workflow is the
contract.

## Working protocol

Follow this order. It exists because the expensive failure in frontend work is
not writing bad code — it is fixing one screen and silently breaking three
others that shared a component.

1. **Read** this file and the architecture.
2. **Check decisions.** If the task contradicts a recorded decision, stop and say
   so. Do not silently override it. See `decisions/decisions.md` for how to
   propose a change.
3. **Check rules.** They are constraints, not suggestions.
4. **Search before writing.** Look for an existing component, hook, helper or
   type that already does this. See `rules/code-reuse.md`.
5. **Run impact analysis** for anything shared. See
   [`workflows/impact-analysis.md`](workflows/impact-analysis.md). This step is
   not optional for shared code.
6. **Plan**, briefly and out loud, before editing more than one file.
7. **Implement.**
8. **Verify** per [`verification/verification.md`](verification/verification.md).
9. **Record** anything a future session would otherwise have to re-derive: a new
   decision, a change in architecture. See
   [`workflows/keeping-context-current.md`](workflows/keeping-context-current.md).

## This context is a scaffold until you fill it in

`architecture/`, `decisions/` and the command table in `verification/` ship with
placeholders, because the CLI that installed them does not know your project.
Until they are replaced they are worse than empty — an agent reads this folder as
the source of truth and will act on a `TODO`.

**[`FILL-IN.md`](FILL-IN.md) is the brief for finishing that**, one file at a
time: what each placeholder must end up containing, where in this repository the
answers actually live, and how to tell when it is done. It is written to be handed
to an agent. Point one at this repository, tell it to work through `FILL-IN.md`,
then review what it wrote — reviewing a draft is far cheaper than writing one, and
the corrections are the part that makes this context worth having.

`rules/` and `workflows/` ship with real content that applies to most frontend
codebases. Adjust them; do not assume they are already correct.
