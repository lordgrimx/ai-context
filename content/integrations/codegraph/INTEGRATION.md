# CodeGraph

**Provides:** `code-search`, `impact-analysis`, `architecture-discovery`
**Upstream:** https://github.com/colbymchenry/codegraph

A pre-built knowledge graph of this codebase, exposed to agents through an MCP
server. Its primary tool is `codegraph_explore`: one call returns entry points,
related symbols and code snippets for a query, instead of a grep-then-open-then-
grep-again loop.

## Why this context cares

The most expensive frontend failure this context is built to prevent — changing
a shared component and breaking an unrelated screen — is bounded by how well you
can answer *"what actually uses this?"*.

A grep sweep answers that badly. It misses re-exports, aliased imports, dynamic
access and string-keyed lookups, and it says nothing about call paths. A graph
query answers it directly. That makes CodeGraph the highest-leverage tool
available for `workflows/impact-analysis.md`.

## When to use it

Prefer `codegraph_explore` over manual search for:

- **Finding usages** — step 1 of impact analysis. Ask for the symbol; you get the
  call sites and the paths that reach them.
- **Tracing a flow** — "how does a value get from this form to the API?" is one
  query rather than ten file reads.
- **Orienting in unfamiliar code** — before drafting `architecture/architecture.md`
  for a project, explore rather than guess.
- **Finding an existing implementation** — rule `R-REUSE-1` says search before
  creating. Searching by behaviour is exactly what a semantic index is good at,
  and exactly what grep is bad at.

## When *not* to trust it

The index is a snapshot. Treat it as a fast way to find candidates, not as proof.

- **After your own edits, it is stale** until `codegraph sync` runs. Do not run
  impact analysis against an index that predates the change you are analysing.
- **It can miss what it cannot see**: values crossing a template string, a
  config file, an environment variable, a runtime registry.
- **Confirm before you act.** Read the call site the graph pointed you at. Rule
  `R-REUSE-5` — never reference an API you have not confirmed — applies to
  anything the graph reports, exactly as it applies to your own memory.

Use it to make the search cheap, then verify by reading. It changes how you find
things; it does not remove the obligation to check them.

## Commands

| Command | Purpose |
|---|---|
| `codegraph init` | Build the index for this repository. Run once. |
| `codegraph sync` | Incremental update. Run after significant changes. |
| `codegraph explore <query>` | Query from the terminal, when MCP is not available. |
| `codegraph status` | Index statistics — use this to check freshness. |
| `codegraph install` | Configure detected agents (Claude Code, Cursor, Codex, Gemini CLI, Copilot, and others). |

## Installation

A `setup.sh` and `setup.ps1` sit next to this file, generated from the
integration metadata. Either run one directly, or let the CLI do it — it prints
every command and asks first:

```bash
npx aictx setup codegraph
```

Both do the same three things:

```bash
npm i -g @colbymchenry/codegraph
codegraph install
codegraph init
```

The vendor also offers piped installers
(`curl -fsSL … | sh`, `irm … | iex`). Those are not in the generated script on
purpose — a file committed into this repository should not fetch and execute
code nobody reviewed. Use them yourself if you prefer; see the upstream README.

Detection here looks only for a `.codegraph/` directory in this project. Its
absence means "not indexed here", not "not installed" — the binary and the MCP
registration live outside the project.

Add `.codegraph/` to `.gitignore`: it is a derived SQLite index, rebuildable from
source, and large.

## Interaction with the rest of this context

`workflows/impact-analysis.md` is written against the **capability**
(`code-search`), not against this product. If CodeGraph is unavailable, the
manual grep procedure in that workflow is still the contract — the analysis steps
and the classification table do not change, only how you gather the call sites.

Reporting stays the same too: say which tool you used and what it returned, so a
reviewer knows whether "14 usages" came from a graph query or from reading.
