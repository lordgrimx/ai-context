# Verification

How to prove a change did not break anything, before reporting it done.

> **Adjust this file.** The commands below are placeholders. Replace them with
> the real ones for this repository — an agent will run exactly what is written
> here.

## Commands

<!-- TODO: replace with the real commands. Delete rows that do not exist rather
     than leaving a command that will fail. -->

| Check | Command | When |
|---|---|---|
| Type check | `TODO` | Every change |
| Lint | `TODO` | Every change |
| Unit tests | `TODO` | Every change |
| Build | `TODO` | Before reporting a non-trivial change done |
| E2E | `TODO` | When routing, auth or checkout is touched |

Run the whole suite, not only the files you touched. A change that breaks a
different test file is exactly the regression you are checking for.

## Manual checks

Type checking and tests do not cover most frontend regressions. For any UI
change, confirm by looking:

- **The screen you changed** renders correctly.
- **One other screen using the same shared component**, if you touched shared
  code. Pick the least similar caller — that is where assumptions break.
- **Loading, empty and error states**, not only the populated happy path.
- **Responsive behaviour** at a narrow width, if layout changed.
- **Keyboard**: tab order and focus are intact; focus is not lost after an
  interaction.
- **Console**: no new warnings or errors, including React key and hydration
  warnings.

## Reporting

Report what you actually ran, with results.

Good:
> `tsc` and `eslint` clean. 84 unit tests pass. Checked `/checkout` and
> `/settings` (both use `Button`) in the browser at 1440px and 375px. I did not
> run the E2E suite.

Not good:
> Everything works.

If a check fails, show the output. Do not describe it, do not summarise it away,
and do not report the task complete. If you could not run something, say which
and why — an unverified change presented as verified is the most costly thing
you can hand a reviewer.

## Definition of done

- [ ] Every command above passes, or its failure is reported explicitly
- [ ] Impact analysis done for shared code, and its result stated
- [ ] No new console warnings
- [ ] Existing loading / empty / error states preserved
- [ ] Change scoped to the request; unrelated fixes listed separately
- [ ] `architecture/` or `decisions/` updated if this change made them untrue
