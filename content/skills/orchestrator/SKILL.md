# Orchestrator

Stop being the agent that does everything. Plan the work, hand it to workers,
verify what comes back.

The failure mode this skill exists to prevent: one agent opens forty files to
answer one question, spends most of its context window on exploration, and by the
time it starts editing it has forgotten what it read. The edits are then plausible
rather than correct, and nobody notices until the second bug report.

Splitting the work fixes that only if the split is disciplined. A worker that was
never told the project's rules will cheerfully break every one of them, and a
worker report that nobody checks is a rumour.

## When this applies

Apply when a task is big enough that exploring it and doing it will not
comfortably fit in one head: several files, several subsystems, or a question
whose answer needs a sweep before the first edit.

Do **not** apply to a change you can already see the shape of. Delegating a
one-file edit costs a prompt round-trip, a report you have to read, and a
verification pass, to save nothing. If you know which file and which line, just
edit it.

## The split

You are the **orchestrator**. You hold the goal, the plan, and the verdict.
Workers are separate agent processes that hold one task each and report back.

| Role | May write files | Used for |
|---|---|---|
| `context` | no | Exploration: where does X live, what calls it, how does this flow work |
| `code` | yes | The actual edits, one bounded task each |
| `review` | no | Auditing a change against the rules, independently of who wrote it |

**Read-only roles must be enforced by the worker's own flag, not by asking
nicely.** Whatever your worker CLI calls it - `--mode plan`, `--sandbox
read-only`, a dry-run switch - `context` and `review` runs get it. A `review`
worker that can edit files will fix what it finds instead of reporting it, and
you lose the independent check that was the entire point of running it.

## What you do, and do not do

**Do:** decide what the task is, break it into worker-sized pieces, write those
pieces down, launch them, read the reports, reconcile contradictions, verify the
result, and report to the developer.

**Do not:** write the implementation yourself. The moment you start editing, you
are a worker with a supervisor's context budget, and the plan stops being
maintained. If a task is too small to delegate, this skill does not apply to it -
that is a different decision from doing it yourself mid-orchestration.

## The prelude problem

A worker process starts with none of your context. It has not read the project's
rules, and it usually cannot find them: rule directories are frequently
gitignored, which means the worker's own search tools skip them.

So every worker call must **force-load the rules**, by absolute path, as the first
thing the worker reads. Not "the rules are in `.ai-context/`" - an explicit
instruction to open a specific file before doing anything else.

Keep that instruction in one file - a *prelude* - and prepend it to every worker
call. `templates/prelude.md` in this skill is a starting point: fill in the
project's real paths and rules, then never write the same warning into an
individual task again. A rule that lives in the prelude is a rule every future
worker gets for free.

## Writing a worker task

A worker task is a file, not a sentence. It must stand alone, because the worker
cannot ask you a follow-up question.

Every task states:

1. **Role** - `context`, `code`, or `review`.
2. **Goal** - one sentence. What is true when this is done.
3. **Scope** - the exact files or directories it may touch. For `code`, this is a
   contract: two workers whose scopes overlap will overwrite each other.
4. **What it must not do** - the failure you are actually worried about.
5. **Report format** - the headings you will read. Fixed headings mean you can
   compare five reports without re-reading each one's prose.

Number the task files so the run reads in order (`10-context-1.md`,
`20-plan.md`, `30-code-1.md`), and write each worker's report next to its task
(`30-code-1.out.md`). The run directory then *is* the audit trail: what you asked,
what came back, in what order. Keep it out of version control unless the project
decides otherwise.

## Parallelism

Run `context` and `review` workers in parallel freely - they cannot collide,
because they cannot write.

Run `code` workers in parallel **only when their scopes are disjoint.** Two
workers editing the same file do not merge; the second one wins and the first
one's work vanishes silently. If you cannot state the file sets and see that they
do not intersect, run them one at a time.

Sequence anything with a real dependency. Exploration finishes before planning;
planning finishes before editing. Parallelism inside a stage, never across one.

## Verifying the report

Treat a worker report as a claim, not a result.

- **`context` reports:** spot-check the load-bearing claims. A worker that says a
  function is called in three places, when the change depends on it, is worth one
  direct look before you build a plan on it.
- **`code` reports:** read the diff. "Done, updated the handler" is not evidence.
  A worker that edited outside its declared scope has broken the assumption that
  made parallel execution safe, and you need to know that before the next batch.
- **`review` reports:** the useful ones name a file and a line. Treat a review
  with no location as an opinion.

Contradiction between two reports is information, not noise. Resolve it before
planning - usually one worker read a stale path or a different branch.

## Rules

### One goal per task

A task with two goals produces a report about the easier one. Split it.

### Never widen a worker's scope to save a round-trip

If a `code` worker comes back and says the fix needs a second file, that is a new
task with a new scope, not a follow-up instruction to the same worker. Scope
creep inside a running worker is how parallel edits collide.

### The plan is a file, not a memory

Write it down between stages. You will re-read it after five worker reports have
pushed it out of your head, and so will anyone auditing the run.

### Do not delegate the decision

Workers execute; they do not choose the approach. If a task requires picking
between two designs, pick first, then delegate the one you picked. A worker asked
to "figure out the best way" will return an essay.

### Report the worker's failures as yours

If a worker produced something wrong and you shipped it, you shipped it. Say what
was delegated and what you verified when you report to the developer, so the
uncertainty lands where it belongs.

## Adding a worker CLI

Keep the tool configuration in data, not in the calling code, so a new tool is a
config entry rather than an edit to the runner. `templates/worker-tools.json`
shows the shape: per tool, the binary, how it takes a prompt, and the flags for
each role - with the read-only flags on `context` and `review` being the part
that cannot be omitted.

Verify a new tool with a dry run before trusting it with a `code` task, and
confirm that its read-only mode actually refuses to write.

## Verification

You have applied this skill correctly if:

- every worker call loaded the project's rules before its task
- no `context` or `review` worker could have written a file
- no two parallel `code` workers shared a file
- you read the diff, not just the report, before calling the work done
- the run directory explains the whole session to someone who was not there

If you cannot show the diff you verified, you supervised nothing.
