# Ponytail

**Provides:** `code-volume-discipline`, `over-engineering-review`
**Upstream:** https://github.com/dietrichgebert/ponytail

A plugin that applies a "lazy senior developer" philosophy: the best code is the
code you never wrote. It puts a decision ladder in front of an agent before it
writes anything —

1. Does this need to exist?
2. Is it already in this codebase?
3. Does the standard library do it?
4. Is it a native platform feature?
5. Is it in an installed dependency?
6. Is it one line?
7. Only then: the minimum that works.

## Why this context cares

Rules `R-REUSE-2` and `R-REUSE-3` here say the same thing from a different angle:
do not reimplement what exists, and do not abstract on the first repetition. The
`coach` skill says do not smuggle in complexity nobody asked for.

Ponytail enforces that budget systematically and reports on it. Where it is
installed, it is the stricter and more specific authority on **how much code to
write**, and it should win.

## Division of responsibility

This is the important part, because these overlap and two authorities saying
almost-the-same-thing is how instructions get ignored.

| Question | Owner |
|---|---|
| How much code should exist? | **Ponytail** — follow its ladder |
| Does this belong in this codebase, and where? | `architecture/`, `rules/` |
| Have we already decided this? | `decisions/` |
| What breaks if I change it? | `workflows/impact-analysis.md` |
| Did the developer understand the change? | `skills/coach` |

Concretely: when Ponytail is active, do **not** restate its ladder in your own
words, and do not argue with it on volume grounds. `coach` keeps its own job —
surface the decision, explain the reasoning, refuse to invent an API — and drops
the "refuse speculative abstraction" argument to Ponytail, which is making it
more rigorously.

When Ponytail is not installed, `coach` and the reuse rules carry that load
alone. Nothing else changes.

## Where it does not apply

Ponytail optimises for less code. Two things in this context are *not* subject to
that budget, and it is worth being explicit so they do not get trimmed:

- **Existing loading, empty, error, focus and accessibility behaviour** —
  `R-SAFE-4` says these survive a change. They look like removable volume and
  are not.
- **The context files themselves** — an architecture entry or a decision record
  is not code, and the cost it prevents is not measured in lines.

If minimising a change would drop one of these, say so rather than silently
choosing one authority over the other.

## Commands

| Command | Purpose |
|---|---|
| `/ponytail [lite\|full\|ultra\|off]` | Set intensity |
| `/ponytail-review` | Review the current diff for over-engineering |
| `/ponytail-audit` | Audit the repository for bloat |
| `/ponytail-debt` | Collect deferred shortcuts |
| `/ponytail-gain` | Benchmark metrics |
| `/ponytail-help` | Quick reference |

`/ponytail-review` fits naturally into `workflows/change-workflow.md` step 8,
alongside `verification/`.

## Installation

Mostly **not scriptable**, and that is a property of the tool rather than an
omission here: Ponytail is a plugin, and its install commands are typed into your
agent, not into a shell.

Type these into Claude Code:

```
/plugin marketplace add DietrichGebert/ponytail
/plugin install ponytail@ponytail
```

Codex: `codex plugin marketplace add DietrichGebert/ponytail` then
`codex plugin add ponytail@ponytail`.
Copilot CLI: `copilot plugin marketplace add DietrichGebert/ponytail` then
`copilot plugin install ponytail@ponytail`.
Cursor and Windsurf: copy the vendor's rules file into `.cursor/rules/` or
`.windsurf/rules/`.

The one shell-installable path is Gemini CLI, so the generated `setup.sh` /
`setup.ps1` next to this file runs that and prints everything else. `npx aictx
setup ponytail` does the same after confirming.

Detection here only checks for those editor rule files in this project. Plugin
installs live in your agent's configuration, outside the project, so "not found"
here does not mean it is inactive.
