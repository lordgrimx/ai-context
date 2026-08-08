# Adding an AI tool adapter

An adapter teaches the CLI how one AI tool wants to be configured. It is the only
place that knows about that tool. Adding one never requires changing
`src/core/`.

## The contract

```ts
export interface Adapter {
  id: string;           // stable, kebab-case; appears in the manifest and in --target
  name: string;         // label in the wizard
  description: string;  // one sentence: where this adapter writes
  plan(input: AdapterInput): AdapterFile[];
}

export interface AdapterInput {
  skills: SkillPackage[];
  contexts: ContextPackage[];
  canonicalDir: string; // ".ai-context"
}

export interface AdapterFile {
  path: string;              // project-relative, POSIX separators
  contents: string;
  mode: 'file' | 'block';
}
```

`plan` must be **pure**: no filesystem access, no dates, no randomness, no
environment reads. Same input, same bytes, every time.

That is not stylistic. Idempotency is implemented by hashing what was written and
comparing on the next run. An adapter that embeds a timestamp makes every file
look edited on every run, and the user gets a conflict prompt for a file nobody
touched.

## `mode: 'file'` vs `mode: 'block'`

| Mode | Use when | Behaviour |
|---|---|---|
| `file` | The path belongs entirely to this tool (`.cursor/rules/x.mdc`) | The CLI owns the whole file |
| `block` | The path is a shared instruction file (`AGENTS.md`, `CLAUDE.md`) | Only the region between `<!-- ai-context:start -->` and `<!-- ai-context:end -->` is managed; everything else is preserved |

Use `block` whenever the file has a life outside this CLI. Users write things in
`AGENTS.md`; taking ownership of the whole file destroys their work.

## Point, do not copy

Adapters emit **entry points**, not content. Skill and context bodies are
installed once into `.ai-context/` by core, and every adapter file references
them by path.

Copying the bodies into each tool's directory would mean N copies drifting apart,
and `.ai-context/` would stop being the source of truth. If a tool genuinely
cannot follow a file reference, that is worth discussing before working around
it — it changes an architectural invariant.

Use the shared renderers in [`src/core/render.ts`](../src/core/render.ts) —
`skillDir`, `contextEntry`, `readingProtocol`, `sharedInstructionBlock`,
`frontmatter` — so that changing how the system describes itself is one edit, not
five.

## Steps

**1. Research the tool.** Where does it look for instructions? Does it support
per-capability files or only one instruction file? Does it need frontmatter, and
what fields decide when a file loads? Get this right; a plausible-looking guess
produces files the tool silently ignores.

**2. Write `src/adapters/<tool>.ts`.**

```ts
import type { Adapter, AdapterFile, AdapterInput } from '../core/types.ts';
import { sharedInstructionBlock } from '../core/render.ts';

/** <Tool> reads project instructions from <path>. */
export const myToolAdapter: Adapter = {
  id: 'my-tool',
  name: 'My Tool',
  description: 'Writes a managed block into MYTOOL.md',
  plan(input: AdapterInput): AdapterFile[] {
    return [{ path: 'MYTOOL.md', mode: 'block', contents: sharedInstructionBlock(input) }];
  },
};
```

**3. Register it** in [`src/adapters/index.ts`](../src/adapters/index.ts). This
is the one central list in the system, and it exists because the wizard needs a
stable display order.

**4. Verify.**

```bash
npm run build
node dist/cli/index.js install --context frontend-developer --target my-tool --cwd /tmp/scratch --yes
node dist/cli/index.js install --context frontend-developer --target my-tool --cwd /tmp/scratch --yes
```

The second run must report every file as already up to date. If it does not, the
adapter is not pure.

Then remove it and confirm the project is left as it was:

```bash
node dist/cli/index.js remove --target my-tool --cwd /tmp/scratch --yes
```

**5. Open the tool** on the scratch project and confirm it actually picks the
files up. This is the step that is easy to skip and the only one that proves the
adapter works.

## Sharing a path with another adapter

Two adapters may target the same conventional file — `codex` and `agents-md` both
write `AGENTS.md`. The planner collapses identical writes to the same path into
one, so selecting both tools is harmless.

If two adapters produce *different* content for one path, the planner throws
rather than letting the last writer win. Route the shared output through a common
helper, as `src/adapters/agents-md.ts` does.

## Checklist

- [ ] `plan` is pure — no clock, no filesystem, no environment
- [ ] `mode: 'block'` for any file a human also writes in
- [ ] Content is pointers to `.ai-context/`, not copies
- [ ] Uses the shared renderers rather than hand-rolled prose
- [ ] Registered in `src/adapters/index.ts`
- [ ] Second install reports no changes
- [ ] Remove leaves the project as it was
- [ ] The actual tool loads the files
