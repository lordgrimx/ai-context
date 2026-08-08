# Rules: code reuse

Constraints on creating new code. Violating these is how a codebase ends up with
four button components and three date formatters that disagree.

## R-REUSE-1 — Search before creating

Before creating a component, hook, utility or type, search the codebase for one
that already does the job. Search by **behaviour**, not by the name you had in
mind: an existing `Chip` will not turn up when you grep for `Tag`.

Search at minimum:
- the shared locations listed in `architecture/architecture.md`
- the feature folder you are working in
- the type or prop names involved

State what you searched for when you report the change. "I searched for X, Y and
Z and found nothing" is a claim the reviewer can check; "no existing component"
is not.

## R-REUSE-2 — The same behaviour is implemented once

If the same behaviour already exists elsewhere, extend or reuse it. Do not
copy-paste a variant. Two copies diverge — the only question is when.

If reuse would require contorting the existing implementation, that is a real
signal: say so, and propose either a small extension or a genuinely separate
concept with a different name.

## R-REUSE-3 — Do not abstract on the first repetition

Two similar implementations are cheaper than one wrong abstraction. Extract a
shared version when there is a **third** case, or when the two cases have
demonstrably identical requirements — not on the first hint of similarity.

A shared component with a boolean prop that switches its entire layout is two
components wearing a trenchcoat. Split it.

## R-REUSE-4 — New shared code needs a reason

Placing something in a shared location is a commitment: everything that imports
it is now coupled to it. Put new code in the feature that needs it, and promote
it to shared when a second feature actually needs it.

When you do promote something, say so explicitly — it changes the blast radius of
every future edit to that file.

## R-REUSE-5 — Never invent an API

Do not reference a prop, method, export, hook or module you have not confirmed
exists by reading it. If you are unsure, read the file. If you cannot, say
plainly that you are guessing rather than writing plausible-looking code.

This is the single most expensive failure mode in agent-written frontend code,
because a hallucinated prop typechecks against a permissive type and fails at
runtime, in one branch, later.
