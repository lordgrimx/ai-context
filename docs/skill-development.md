# Creating a skill

This document is a **contract**. An agent that reads it should be able to add a
correct skill to this repository without reading the rest of the codebase.

## What a skill is

A skill is **one reusable capability or behaviour** that an AI agent can apply,
written as prose instructions. It is not code, not configuration, and not
project-specific.

The test for whether something is a skill: *could this be dropped into an
unrelated project and still be useful?* If it mentions your folder structure,
your libraries or your product, it is not a skill — it belongs in a context (see
[context-development.md](context-development.md)).

## Skill vs. rule vs. context

These get confused constantly, so the distinction is worth stating plainly:

| Concept | Answers | Scope | Lives in |
|---|---|---|---|
| **Skill** | What can the agent *do*? | Project-independent | `content/skills/<id>/` |
| **Rule** | What must it do / not do? | Project-specific | a context's `rules/` |
| **Architecture** | How does the system work? | Project-specific | a context's `architecture/` |
| **Decision** | Why does it work that way? | Project-specific | a context's `decisions/` |
| **Workflow** | In what order? | Either | a context's `workflows/` |
| **Verification** | How do I know it worked? | Project-specific | a context's `verification/` |
| **Integration** | What external tool can do this for me? | Project-independent | `content/integrations/<id>/` |

A skill can *contain* rules — `coach` does. The difference is that a skill's
rules describe how to exercise the capability anywhere, while a context's rules
describe constraints of one codebase.

## When to create one

Create a skill when **all** of these hold:

- The behaviour is one you would otherwise re-explain in every session.
- It is independent of any particular codebase.
- It is worth 100–300 lines of instruction. Less than that is a sentence in a
  context; much more usually means you are describing two skills.
- You can state how to tell whether it was applied correctly.

Do **not** create a skill for:

- something already covered by an existing skill — extend that one instead
- project-specific conventions — those are context rules
- a single instruction — put it where it is needed
- a workflow that only makes sense inside one domain — that is a context workflow

## Folder structure

```
content/skills/<id>/
├── skill.json      required - metadata
├── SKILL.md        required - the skill itself
└── templates/      optional - files the reader fills in and keeps
```

Extra files are allowed and are copied verbatim alongside `SKILL.md`. Use them
for long reference material that would bury the instructions, and link to them
from `SKILL.md`. Do not add files nobody links to.

`templates/` is the conventional home for a starting point the reader is meant to
edit — `orchestrator` ships a worker prelude and a tool-registry shape there. A
template is not documentation: it is a file that ends up in the reader's project
with their values in it, so leave the blanks obvious and say in `SKILL.md` what
fills them.

### `skill.json`

```json
{
  "id": "coach",
  "name": "Coach",
  "description": "One sentence, written so a tool can decide when to load this skill.",
  "version": "1.0.0",
  "tags": ["collaboration"],
  "requires": []
}
```

| Field | Required | Rules |
|---|---|---|
| `id` | yes | lowercase kebab-case; **must equal the folder name**; never changes |
| `name` | yes | human-readable title |
| `description` | yes | one sentence; copied into every tool's frontmatter, so it is what decides when the skill triggers |
| `version` | yes | semver; bump when `SKILL.md` changes meaningfully |
| `tags` | no | grouping labels |
| `requires` | no | ids of skills installed alongside this one |

The registry validates all of this at load time. A malformed `skill.json` fails
the whole CLI rather than installing something broken.

## Naming

- **id**: a noun or role, lowercase kebab-case — `coach`, `api-designer`,
  `test-writer`. Not a sentence, not a verb phrase, no version suffix.
- The id is permanent. It is the manifest key and the filename in every
  installed project; renaming it orphans files in every project that has it.

## Writing `SKILL.md`

Structure that has worked:

```markdown
# <Name>

<One paragraph: what this changes about how the agent behaves, and the specific
failure it prevents. Name the failure - it is what makes the skill memorable.>

## When this applies
<Trigger conditions. Also state when it does NOT apply - a skill that claims to
apply always will be ignored.>

## The core loop
<3-6 numbered steps.>

## Rules
### <Imperative heading>
<What to do, then why. One rule per heading.>

## Interaction shape
<A short good example and a short bad example. Concrete beats abstract.>

## Verification
<How to tell whether the skill was actually applied.>
```

### Guidance

**Write instructions, not descriptions.** "Name the decision before writing code"
works. "This skill is about being collaborative" does not.

**Say what not to do.** Most of a skill's value is in the failure modes it rules
out. Be specific: name the bad pattern.

**Include a negative example.** A contrasting bad example is usually the single
most useful part of the file.

**Give it an off switch.** Every skill needs a "does not apply when" section, or
it will fire on tasks where it is noise.

**Keep it under ~300 lines.** Beyond that it stops being read in full.

**Do not duplicate other skills.** Link with a relative path instead:
`../other-skill/SKILL.md`.

## Dependencies

Declare them in `requires`. Dependencies are resolved transitively, deduplicated,
and installed automatically; a cycle is a hard error at load time.

Use dependencies sparingly. Two skills that always appear together are usually
one skill.

## Testing a skill

Automated tests cover the *plumbing* — that the skill is discovered, validated,
copied, and rendered into each tool. Add nothing to `test/` for a new skill; the
existing registry tests already parameterise over everything in `content/`.

What automated tests cannot check is whether the skill *works*. Do that by hand:

1. `npm run build`
2. Install it into a scratch project:
   ```bash
   node dist/cli/index.js install --skill <id> --target claude-code --cwd /tmp/scratch --yes
   ```
3. Confirm it is on disk in both places: `.ai-context/skills/<id>/SKILL.md` and
   `.claude/skills/<id>/SKILL.md`.
4. Run the install a second time and confirm the report says every file is
   already up to date.
5. Open a real agent session in that project and give it a task the skill should
   change the handling of. Compare against the same task without the skill. If
   you cannot tell the difference, the skill is not specific enough.

## Adding a skill: checklist

- [ ] `content/skills/<id>/skill.json` with `id` matching the folder name
- [ ] `content/skills/<id>/SKILL.md` with a "when this does not apply" section
- [ ] `npm test` passes
- [ ] Installed into a scratch project and verified on disk
- [ ] Re-ran the install and confirmed nothing changed the second time
- [ ] Tried it against a real task

No registration step exists. Discovery is folder-driven — a new folder under
`content/skills/` is picked up automatically by
[`loadRegistry`](../src/core/registry.ts). There is deliberately no central list
to forget to update.

## How a skill reaches an AI tool

Understanding this prevents a class of mistakes when authoring:

1. `loadRegistry` reads `content/skills/*/skill.json`.
2. `buildPlan` copies the skill's files to `.ai-context/skills/<id>/` in the
   target project — the canonical copy.
3. Each selected adapter renders a small tool-native file that **points at** the
   canonical copy: `.claude/skills/<id>/SKILL.md`, a `.mdc` rule for Cursor, a
   line in the `AGENTS.md` block.
4. The manifest records every file with a hash so it can be updated or removed.

So: `SKILL.md` is read by the agent *after* it follows the pointer. It must stand
on its own, because the stub carries only the description. And the `description`
in `skill.json` is what decides whether the agent follows the pointer at all —
write it as a trigger condition, not as a summary.
