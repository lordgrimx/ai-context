# Rules: naming and structure

## R-NAME-1 — Follow the existing convention, exactly

Look at the sibling files before naming anything. Casing for files, casing for
components, plural or singular folder names, `index` re-exports or direct
imports, suffix conventions (`*.types.ts`, `use*`, `*Provider`) — copy what is
already there.

If the repository is inconsistent, follow whichever convention dominates the
folder you are editing, and say that you noticed the inconsistency.

## R-NAME-2 — Name for the domain, not the mechanism

`CustomerInvoiceRow` beats `TableRow2`. `useCheckoutTotals` beats `useCalc`.
The name should survive a refactor of the implementation.

## R-NAME-3 — A file's location is part of its meaning

Put a file where `architecture/architecture.md` says that kind of file goes. If
nothing in the architecture covers it, say so and propose a location rather than
inventing a new top-level folder.

New top-level folders are an architectural change and need to be recorded.

## R-NAME-4 — Do not rename as a side effect

A rename touches every import and buries the real change in the diff. Rename in
its own change, or not at all.

## R-NAME-5 — Types describe reality

Do not widen a type to make an error go away. If a value can be `undefined`,
model it and handle it. Casting through `any` or `as unknown as T` to silence the
compiler converts a build error into a runtime error, which is strictly worse.

When a type is genuinely wrong, fix the type and check the call sites — that is
an impact analysis (see `change-safety.md`).
