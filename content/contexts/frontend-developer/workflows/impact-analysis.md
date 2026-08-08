# Workflow: impact analysis

Run this **before** editing anything shared. It is the answer to "the agent fixed
one page and broke two others".

Cost: a few minutes. Cost of skipping it: a regression found by a user.

## When to run it

Always, for:
- any file in a shared location (see `../architecture/architecture.md`)
- any component imported by more than one feature
- any exported type, hook, utility or constant
- any change to a prop, its type, or its default
- any change to shared styling, tokens or global CSS

Skip it for code with exactly one caller inside the feature you are editing —
but confirm that it has one caller rather than assuming it.

## Procedure

### 1. Find every usage

**If an integration providing `code-search` is installed** — check
`../../../integrations/` — use it. One query returns call sites and the paths
that reach them, and it sees re-exports and aliased imports that a text search
misses. Make sure its index is current first; an index that predates your change
is worse than no index. `codegraph` is the one shipped with this system.

**Otherwise, search by hand.** Search for the symbol name, then for the import
path. Both — a re-export or an aliased import will hide from a single search.

```
<symbol>
from '<module path>'
```

Either way, include tests, stories and fixtures. A broken story is a broken
component. And either way, **read the call sites you found** — a tool that
locates code has not verified it, and `R-REUSE-5` applies to what a graph
reports exactly as it applies to what you remember.

### 2. Classify each call site

For each usage, decide which it is:

| Class | Meaning | Action |
|---|---|---|
| Unaffected | Does not touch what you are changing | Note it, move on |
| Compatible | Behaviour changes, but harmlessly | Note *why* it is harmless |
| Breaking | Requires a change at the call site | Must be updated in this change |

An unclassified call site means the analysis is not finished. "Probably fine" is
not a classification.

### 3. Check the runtime edges the compiler cannot see

Type checking will not catch these, so check them by reading:

- **Conditional rendering** — does a caller render this only in a branch you did
  not test?
- **Prop spreading** — `{...props}` hides which props actually arrive.
- **Dynamic access** — `component[name]`, string-keyed lookups, dynamic imports.
- **CSS reach** — global selectors, cascade order, a shared class name.
- **Layout assumptions** — did you change intrinsic size, spacing or overflow in
  a component that callers position themselves?
- **State and effects** — changing a dependency array, a key, or memoisation
  changes when things re-run for every caller.

### 4. Decide and state the plan

Write, in one short block:

- what changes
- which call sites break and how each will be handled
- what you deliberately are not touching
- what you could not verify

The last line matters most. An honest "I could not check the Storybook usages"
lets a reviewer cover the gap; silence does not.

### 5. If the blast radius is large, change the approach

More than a handful of breaking call sites usually means the change is wrong for
the shape of the code. Consider instead:

- an additive, optional prop (see `../rules/change-safety.md`, R-SAFE-2)
- a new variant alongside the existing component
- splitting one over-loaded shared component into two honest ones

Say which you chose and why.

## Reporting

Include the result in your summary, briefly:

> `Button` is used in 14 places (`codegraph_explore`, index synced first). The new
> `tone` prop is optional and defaults to the current styling, so 13 are
> unaffected. `CheckoutBar` passed `variant` and `tone` together, which is now
> ambiguous — updated it explicitly. Storybook stories were not run.

Name the tool you used. "14 usages" from a synced graph query and "14 usages"
from one grep are different claims, and the reviewer needs to know which they
are reading.
