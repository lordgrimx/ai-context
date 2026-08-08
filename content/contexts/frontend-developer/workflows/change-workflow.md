# Workflow: making a change

The default order of operations for any frontend task. Deviating is fine when the
task is trivial; skipping steps 3 and 7 on a non-trivial task is not.

## 1. Understand the request

Restate what is being asked in one sentence. If two readings lead to different
code, ask — once. Otherwise pick the more likely reading, state the assumption,
and continue.

## 2. Load context

Read [`../context.md`](../context.md) if you have not this session, then the
parts of `architecture/` relevant to the area you are touching.

## 3. Check decisions and rules

Scan `../decisions/decisions.md` for anything covering this area. If the task
contradicts a decision, stop and say so (R-SAFE-6).

Re-read the rules that apply to the kind of change you are making.

## 4. Find what already exists

Search for existing components, hooks, utilities and types that do the job or
part of it (R-REUSE-1). Read the ones you find — including the one you plan to
modify, in full. Do not work from the parts of a file you happened to see.

## 5. Impact analysis

For anything shared, run [`impact-analysis.md`](impact-analysis.md). This is the
step that prevents the regression class this whole context exists for.

## 6. Plan

For anything touching more than one file, state the plan first: files, order,
what each change does. Short — a list, not an essay. Its purpose is to be
disagreed with cheaply, before the work is done.

## 7. Implement

Follow the surrounding conventions (R-SAFE-3). Keep the change scoped to the
request (R-SAFE-5). Do not invent APIs (R-REUSE-5).

## 8. Verify

Run [`../verification/verification.md`](../verification/verification.md).
Do not report completion before it passes.

## 9. Report honestly

Say what changed, what you verified, and what you did not. If a check failed,
show the output rather than describing it. If part of the task is unfinished, say
which part and why — scaling the work down is not your call.

## 10. Update the context

If this change makes something in `architecture/` untrue, or settles a question
worth recording, update it now. See
[`keeping-context-current.md`](keeping-context-current.md).

If you changed a file's public surface — exports, signatures, return shapes,
dependencies — and the `docs-sync` skill is installed, update that file's pages
too. Documentation that describes the previous signature is worse than none,
because a reader will act on it.
