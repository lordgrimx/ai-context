# Working in this repository

`aictx` installs AI skills and domain contexts into other projects and renders
them for each AI coding tool. Start with [README.md](README.md).

## Where things go

| You want to | Do this | Read first |
|---|---|---|
| Add a skill | Create `content/skills/<id>/` | [docs/skill-development.md](docs/skill-development.md) |
| Add a context manager | Create `content/contexts/<id>/` | [docs/context-development.md](docs/context-development.md) |
| Support an external tool | Create `content/integrations/<id>/`, or `npx aictx add <repo>` for one only this project needs | [docs/integration-development.md](docs/integration-development.md) |
| Support a new AI tool | Add `src/adapters/<tool>.ts`, register it in `src/adapters/index.ts` | [docs/adapter-development.md](docs/adapter-development.md) |
| Change install behaviour | `src/core/` | [docs/installation.md](docs/installation.md) |

Skills, contexts and integrations are discovered from folders. There is no list
to register them in — do not add one.

A project's own integrations are discovered the same way, from
`.ai-context/sources/integrations/`. They are ordinary registry entries from that
point on; nothing downstream has a special case for them.

## Invariants

Break these and the system stops being safe to run twice:

1. **Adapters are pure.** `plan()` reads no filesystem, no clock, no environment.
   Impurity makes every file look hand-edited on the next run.
2. **Core knows no AI tool.** Nothing in `src/core/` may reference a tool's paths
   or formats. The dependency direction is `cli → core`, `adapters → core/types`.
3. **Bodies live once.** Skill and context content is installed to `.ai-context/`;
   adapters emit pointers, never copies.
4. **Shared human files use `mode: 'block'`.** Never take ownership of a whole
   `AGENTS.md`, `CLAUDE.md` or `GEMINI.md`.
5. **A `id` is permanent.** It is the manifest key; renaming orphans files in
   every project that installed it.
6. **Never overwrite an edited file without asking.** The manifest hash is what
   distinguishes "upstream changed" from "the user changed it".
7. **Installing an integration never executes anything.** It writes guidance and
   generated setup scripts. Running them is a separate, explicit step (`aictx
   setup`) that prints every command and confirms first. Detection is read-only
   and project-local; "not found" never means "not installed". Generated scripts
   must never pipe a remote installer into a shell — the registry rejects it.
8. **Workflows depend on capabilities, not products.** Write `code-search`, not
   `codegraph`, so a future tool slots in without editing a workflow.
9. **Generated files are generated from metadata, never checked in.** `setup.sh`,
   `setup.ps1` and `FILL-IN.md` are renderings of `integration.json` /
   `context.json`; the registry rejects a checked-in copy of any of them. A
   generated file that can be edited by hand is a file that will drift from the
   metadata the CLI actually prints.
10. **An extracted definition is never presented as verified.** Anything derived
    from an upstream README carries `origin.reviewed: false`, `provides:
    ["unclassified"]`, and a visible draft notice in everything that renders it.
    Do not add a code path that promotes one automatically.

## Keep the code documentation in sync

`docs-sync/` holds three human-facing pages per source file. **After changing a
source file's public surface** — adding, removing, renaming or re-signaturing an
export, changing what it returns, changing its dependencies — update its pages
and rebuild the index:

```bash
npx aictx docs
```

Use the `docs-sync` skill (`/docs-sync` in Claude Code) to write the pages; it
carries the format contract. Skip this when you changed only the inside of a
function and nothing about how it is called — re-documenting an unchanged
contract is churn.

`npx aictx docs --check` fails when the index is stale, a page documents deleted
code, or a source file has no pages. Treat its output as a task list.

## Before reporting a change done

```bash
npm run typecheck
npm test
npm run build
npx aictx docs --check
```

Then verify end to end against a scratch directory, because the tests cover the
plumbing and not the output:

```bash
node dist/cli/index.js install --context frontend-developer --target claude-code --cwd /tmp/scratch --yes
node dist/cli/index.js install --context frontend-developer --target claude-code --cwd /tmp/scratch --yes  # must report no changes
node dist/cli/index.js remove --target claude-code --cwd /tmp/scratch --yes                                # must leave the project clean
```

The second install reporting anything other than "already up to date" means an
adapter is impure or a renderer is non-deterministic.

Report what you actually ran. If a check failed, show its output.
