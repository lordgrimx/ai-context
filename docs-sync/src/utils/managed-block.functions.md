---
title: managed-block functions
kind: functions
source: src/utils/managed-block.ts
summary: extractBlock, upsertBlock and removeBlock — read, write and delete the marked region of a shared file.
related: src/core/installer.ts
---

# `src/utils/managed-block.ts` — functions

Three exported functions and one private helper. All pure: string in, string out,
no filesystem, no clock.

---

## `extractBlock`

```ts
export function extractBlock(fileContents: string): string | null
```

**Purpose**
Return the body between the markers, or `null` when the file has no managed
block.

**Why it is written this way**
`null` rather than `''` because the caller has to distinguish two genuinely
different situations: *no block yet* (write one) and *block present but empty*
(a legitimate state that should compare equal to an empty desired body). Collapse
them and the installer reports `created` for a file it has already written.

**Algorithm**

1. Run `BLOCK_PATTERN.exec` over the whole file.
2. No match → `null`.
3. Match → return capture group 1, defaulting to `''` if the group is undefined.

**Methods and APIs used**

| Call | Why this one |
|---|---|
| `RegExp.exec` | Returns the capture groups. `test` would only say whether a block exists. |

**Called from**

| Location | Why |
|---|---|
| [`src/core/installer.ts:150`](../core/installer.functions.md) (`applyBlock`) | Read the current body to compare against the manifest hash and the desired body |
| [`src/core/installer.ts:196`](../core/installer.functions.md) (`deleteTracked`) | Confirm the block is still ours before removing it |

**Dependencies**

- `BLOCK_PATTERN`, module-private, built once from the two marker constants.
- Pure: no side effects.

**Edge cases and failure modes**

- Unclosed block (start marker, no end marker) → `null`, treated as "no block",
  so the next `upsertBlock` appends a fresh one and leaves the broken fragment in
  place. Visible to the user rather than silently swallowed.
- Multiple blocks → the pattern is non-greedy, so the **first** is returned.
  `upsertBlock` only ever creates one, so this is only reachable via hand editing.

---

## `upsertBlock`

```ts
export function upsertBlock(fileContents: string | null, body: string): string
```

**Purpose**
Return the file contents with the managed block set to `body` — inserting it if
absent, replacing it if present.

**Why it is written this way**
The three branches are ordered by how often they occur and how destructive a
mistake would be. Missing-or-empty file first (nothing to preserve), then
replace-existing (the common repeat-install path), then append (first install
into a file that already had content). The append branch is last because it is
the only one that has to reason about the user's existing text.

`fileContents: string | null` accepts the "file does not exist" case directly, so
the caller does not have to branch before calling. That keeps `applyBlock` in the
installer to a single code path.

**Algorithm**

1. Build `wrapped` = start marker, `\n`, `body.trimEnd()`, `\n`, end marker.
2. If `fileContents` is `null` or blank → return `wrapped` plus a trailing
   newline. Nothing to preserve.
3. If `BLOCK_PATTERN` matches → `String.replace` the matched region with
   `wrapped`. Everything outside is untouched.
4. Otherwise → strip trailing whitespace from the existing content, append a
   blank line, then `wrapped` and a trailing newline.

**Methods and APIs used**

| Call | Why this one |
|---|---|
| `String.replace(regexp, string)` | Replaces exactly the matched span; nothing else in the file can move. |
| `body.trimEnd()` | The stored hash is of the trimmed body, so trimming here keeps write and read symmetric. |
| `.replace(/\s*$/, '')` | Normalises the join point so appending twice cannot produce a growing run of blank lines. |

**Called from**

| Location | Why |
|---|---|
| [`src/core/installer.ts:159`](../core/installer.functions.md) (`applyBlock` → local `write`) | Write or refresh the block during install and update |
| [`test/managed-block.test.ts`](../../../test/managed-block.test.ts) | Idempotency and preservation tests |

**Dependencies**

- `BLOCK_START`, `BLOCK_END`, `BLOCK_PATTERN`.
- Pure.

**Edge cases and failure modes**

- Called twice with the same body → byte-identical output. Asserted by the test
  "is stable across repeated writes of the same body"; the installer's
  `unchanged` outcome depends on it.
- `body` with trailing newlines → trimmed, so callers need not normalise.
- File that is only whitespace → treated as empty, so the result has no leading
  blank lines.

---

## `removeBlock`

```ts
export function removeBlock(fileContents: string): string | null
```

**Purpose**
Remove the managed block. Return `null` when the block was the entire file, so
the caller can delete the file rather than leave an empty one.

**Why it is written this way**
The `null` return is the whole design. Uninstalling should leave a project as it
was found: if this CLI created `CLAUDE.md`, removal should delete it; if the user
already had one, removal should keep their content and only strip our region.
Returning a string in both cases would force the caller to re-derive
"is this now empty?", and a caller that got it wrong would litter every project
with empty files.

**Algorithm**

1. No block present → return the input unchanged. Removing twice is safe.
2. Replace the matched region with `''`, then `trim()` the whole result.
3. Empty after trimming → `null`, meaning "delete the file".
4. Otherwise → the trimmed content plus a single trailing newline.

**Methods and APIs used**

| Call | Why this one |
|---|---|
| `String.trim()` | Decides emptiness after removal; also cleans the blank line that `upsertBlock`'s append branch introduced. |

**Called from**

| Location | Why |
|---|---|
| [`src/core/installer.ts:203`](../core/installer.functions.md) (`deleteTracked`) | Strip the block during `remove`, deleting the file when nothing else remains |

**Dependencies**

- `BLOCK_PATTERN`.
- Pure. The caller performs the deletion.

**Edge cases and failure modes**

- File with no block → returned unchanged, never `null`. Removal is idempotent.
- File that was only the block plus whitespace → `null`.
- Hand-edited block → this function does not check ownership. `deleteTracked`
  compares the hash first and skips the call entirely when the user edited it.

---

## `escapeRegExp` (private)

```ts
function escapeRegExp(value: string): string
```

**Purpose**
Escape regex metacharacters so the marker constants can be embedded in
`BLOCK_PATTERN` as literals.

**Why it is written this way**
The markers are HTML comments containing `!` and `-`, which are currently
harmless in a pattern. The escape exists so that changing the marker text — to
something containing `(`, `.` or `?` — cannot silently turn the pattern into
something that matches the wrong thing.

**Algorithm**

1. Replace each character in `.*+?^${}()|[]\` with a backslash-prefixed copy.

**Called from**

| Location | Why |
|---|---|
| `src/utils/managed-block.ts:11` (module initialisation) | Build `BLOCK_PATTERN` once at load |

**Dependencies**

- Pure.
