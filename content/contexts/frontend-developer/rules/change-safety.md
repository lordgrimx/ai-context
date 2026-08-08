# Rules: change safety

Constraints on modifying code that already works. These target one specific
failure: fixing one screen and breaking another that shared something with it.

## R-SAFE-1 — Analyse impact before editing shared code

Before changing anything under a shared location, find every usage and check
each one. The full procedure is in
[`../workflows/impact-analysis.md`](../workflows/impact-analysis.md).

"Shared" means: imported from more than one feature, exported from a shared
folder, or part of a public API surface. When unsure, treat it as shared.

## R-SAFE-2 — Additive changes to shared components

Changing a shared component to fix one caller must not change behaviour for the
others. In practice:

- New props are optional, with a default that reproduces today's behaviour.
- Do not rename or remove an existing prop in the same change that adds a feature.
  Split it into two changes so each is reviewable and revertible.
- Do not change default styling, spacing or layout to suit one screen. Take a
  prop, or make a variant.

If the change cannot be additive, that is a legitimate outcome — say so, list the
affected call sites, and update them deliberately.

## R-SAFE-3 — Match the surrounding conventions

New code reads like the code around it: same naming, same file organisation, same
error handling, same import style. If you believe a convention is wrong, say so
separately; do not introduce a competing one silently. Two conventions are worse
than one bad convention.

## R-SAFE-4 — Preserve existing behaviour unless asked to change it

Loading states, error states, empty states, focus handling, keyboard behaviour
and accessibility attributes that already exist stay. They are the parts most
often dropped in a rewrite because they are invisible in the happy path.

## R-SAFE-5 — Keep scope to the request

Do not reformat untouched files, upgrade dependencies, rename unrelated
variables, or "clean up" adjacent code as part of a feature change. It buries the
actual change in the diff and makes reverting impossible.

Note the things worth fixing, and mention them separately.

## R-SAFE-6 — Stop when the change contradicts a decision

If doing the task as described requires contradicting an entry in
`../decisions/decisions.md`, stop and say which decision, rather than routing
around it. Working around a recorded decision without mentioning it is the
failure the decisions folder exists to prevent.
