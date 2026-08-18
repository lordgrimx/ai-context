# Creating a context manager

A **context manager** is everything an agent needs to work competently in one
domain: how the system is built, why it is built that way, what it must not
break, in what order to work, and how to check the result.

A skill makes an agent behave a certain way anywhere. A context makes an agent
effective *here*. See [skill-development.md](skill-development.md) for the full
comparison table.

## When to create one

Create a context when a domain has enough accumulated knowledge that an agent
starting fresh would get it wrong — architecture worth writing down, decisions
worth not re-litigating, invariants worth protecting.

Do not create one for a domain you can describe in a paragraph. Add a rule to an
existing context instead.

## Folder structure

```
content/contexts/<id>/
├── context.json                    required - metadata
├── context.md                      required - entry point, read first
├── README.md                       for humans setting it up
├── architecture/architecture.md    how the system works now
├── decisions/decisions.md          why it works that way
├── decisions/TEMPLATE.md           format for adding one
├── rules/*.md                      hard constraints, grouped by theme
├── workflows/*.md                  order of operations
└── verification/verification.md    how to prove nothing broke
```

**Create only the layers you have content for.** A folder holding one file that
says "TODO: fill this in later" teaches an agent that this directory is not worth
reading. `frontend-developer` ships every layer because every layer has real
content; a narrower context may legitimately have three.

### `context.json`

```json
{
  "id": "frontend-developer",
  "name": "Frontend Developer",
  "description": "One sentence - decides when a tool loads this context.",
  "version": "1.0.0",
  "entry": "context.md",
  "skills": ["coach"],
  "fillIn": [
    {
      "path": "architecture/architecture.md",
      "purpose": "One sentence: what this file must end up containing.",
      "sources": ["Where the answers live in the target repository."],
      "done": ["A checkable statement that is true once the file is finished."]
    }
  ]
}
```

`id` must equal the folder name and is permanent. `entry` must exist — the
registry checks it at load time. `skills` lists skill ids that are installed
alongside the context; contexts never copy a skill body, they reference it, so
each skill keeps exactly one source of truth.

`fillIn` is covered below.

## The layers

Each layer owns its information **exclusively**. The rule for deciding where
something goes is the question it answers:

### `context.md` — the entry point

The first thing an agent reads. It must contain, and mostly only contain:

- what this context covers
- a table of the layers and when to read each
- the working protocol: the numbered order of operations
- an honest note about which parts are placeholders

Keep it short. It is loaded at the start of many sessions.

### `architecture/` — how it works now

Present tense, descriptive. Stack, folder layout, where shared code lives, the
component model, state, one worked end-to-end data flow, dependency rules, and —
importantly — the known rough edges, so an agent does not confidently propagate a
pattern you are trying to retire.

No rationale here (that is `decisions/`) and no instructions (that is `rules/`).

### `decisions/` — why it works that way

Append-only log. Each entry: decision, context, alternatives considered,
consequences, status. Superseded entries stay, marked. The rejected alternatives
are most of the value — without them the next session re-evaluates the same
options from scratch, which is exactly what this layer exists to stop.

The `TEMPLATE.md` in this layer is the contract for adding an entry.

### `rules/` — what to do and not do

Deterministic constraints, one theme per file, each rule with a stable id
(`R-REUSE-1`) so other files can cite it. Imperative mood. Each rule says what to
do *and* why in one or two sentences — a rule with no reason gets ignored the
first time it is inconvenient.

### `workflows/` — in what order

Sequenced procedures for recurring, error-prone work. The one that earns its
place in almost every context is impact analysis: find usages, classify them,
check the runtime edges the compiler cannot see, state the plan, admit what you
could not verify.

### `verification/` — how to prove it worked

The real commands, plus the manual checks that commands do not cover, plus a
definition of done. This layer must be edited per project; a placeholder command
here is worse than none, because an agent will run it.

## Placeholders

A shipped context cannot know the project it lands in. `architecture/` and
`decisions/` therefore ship as templates. Mark them unmistakably:

```markdown
> **Status: placeholder.** Replace with what is true in this repository. An agent
> treats this file as the source of truth, so a wrong entry is more dangerous
> than a missing one — delete what you cannot confirm.
```

Ship real content wherever it is genuinely portable — most reuse, change-safety
and impact-analysis guidance is.

## `fillIn` — the brief for finishing the scaffold

Marking a file as a placeholder tells a reader not to trust it. It does not tell
anyone how to fix it, and "somebody will fill this in later" is how a context
stays a `TODO` tree forever.

So every placeholder gets a `fillIn` entry, and the CLI renders them into
`FILL-IN.md` inside the installed context. That file is generated — the registry
rejects a checked-in copy, exactly like `setup.sh` — so it can never list a
placeholder the context no longer ships.

| Field | What goes in it |
|---|---|
| `path` | Context-relative path of the placeholder. Must be a file the context ships; the registry checks. |
| `purpose` | One sentence: what the file must end up containing, and why a wrong answer costs more than a gap. |
| `sources` | Where the answers live **in the target repository**. |
| `done` | Checkable statements, rendered as a checklist. |

`sources` is the field that does the work. The failure being prevented is an
agent writing a plausible architecture from its priors instead of from this
codebase, and the fix is naming the files it should have opened:

```json
"sources": [
  "`package.json` - framework, build tool, test runner",
  "Lint config - import restrictions there are dependency rules that are already enforced",
  "The git log, for reverts and \"switch X to Y\" commits"
]
```

Not this, which is a heading with extra words:

```json
"sources": ["Look at the project structure", "Understand the conventions"]
```

Write `done` as statements somebody could disagree with. "The architecture file is
complete" cannot be checked. "Every `TODO` is either replaced or its row is
deleted" can.

Both fields are required for every entry — the registry refuses a `fillIn` target
without them, because a brief that is only a list of file paths is a `TODO` list
with extra steps.

## Avoiding duplication

The most common failure in a context folder is the same fact stated in three
files, which then drift and contradict each other. Before adding a paragraph, ask
which question it answers, put it in that one layer, and link from the others
with a relative path.

If two layers seem to need the same sentence, one of them is describing the
wrong thing.

## Testing

Same as skills — the plumbing is covered by the existing suite, the content is
not. Install into a scratch project, confirm the tree lands correctly, re-run for
idempotency, then give an agent a real task in a project that has the context and
see whether it reads the layers in the intended order.

## Checklist

- [ ] `context.json` with `id` matching the folder and an `entry` that exists
- [ ] `context.md` with the layer table and the working protocol
- [ ] Only layers that have real content
- [ ] Placeholders clearly marked as placeholders
- [ ] Every placeholder has a `fillIn` entry with real `sources` and `done`
- [ ] No `FILL-IN.md` checked in — it is generated
- [ ] Every rule has an id and a reason
- [ ] No fact stated in two layers
- [ ] `npm test` passes
- [ ] Installed into a scratch project and re-run for idempotency

Discovery is folder-driven; there is no list to register it in.
