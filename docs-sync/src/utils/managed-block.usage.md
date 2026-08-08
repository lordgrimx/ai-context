---
title: managed-block usage
kind: usage
source: src/utils/managed-block.ts
summary: How to read, write and strip the managed region of a shared instruction file.
related: src/core/installer.ts
---

# `src/utils/managed-block.ts` — usage

## Import

```ts
import {
  BLOCK_END,
  BLOCK_START,
  extractBlock,
  removeBlock,
  upsertBlock,
} from '../utils/managed-block.ts';
```

## Minimal example

```ts
const updated = upsertBlock(null, '## AI context\n\nRead .ai-context/README.md');
// <!-- ai-context:start -->
// ## AI context
//
// Read .ai-context/README.md
// <!-- ai-context:end -->
```

## `upsertBlock`

### Parameters

| Name | Type | Required | Default | Meaning |
|---|---|---|---|---|
| `fileContents` | `string \| null` | yes | — | Current contents; `null` when the file does not exist |
| `body` | `string` | yes | — | Markdown to place between the markers. Trailing whitespace is trimmed |

### Returns

`string` — the complete new file contents, always ending in a newline. Write it
as-is; do not append or trim it further, or the hash the installer stores will
not match what it reads back.

### Examples

```ts
const onDisk = await readFileIfExists(absolute);
await writeFileEnsuringDir(absolute, upsertBlock(onDisk, desiredBody));
```

From `applyBlock` in [`src/core/installer.ts`](../core/installer.usage.md) — the
only production call site. Note that `readFileIfExists` returning `null` is
passed straight through; no branch is needed.

## `extractBlock`

### Parameters

| Name | Type | Required | Default | Meaning |
|---|---|---|---|---|
| `fileContents` | `string` | yes | — | Contents to read the block out of |

### Returns

`string | null` — the body without the markers or surrounding newlines, or `null`
when there is no block. Equal to `body.trimEnd()` from the matching
`upsertBlock` call.

### Examples

```ts
const currentBody = onDisk === null ? null : extractBlock(onDisk);

if (currentBody === null) {
  // no block yet → create
} else if (normalize(currentBody) === normalize(desiredBody)) {
  // already correct → write nothing
}
```

From `applyBlock`. The `null` from a missing file and the `null` from a missing
block are handled by the same branch, which is why the ternary is safe.

## `removeBlock`

### Parameters

| Name | Type | Required | Default | Meaning |
|---|---|---|---|---|
| `fileContents` | `string` | yes | — | Contents to strip the block from |

### Returns

`string | null` — the remaining contents, or **`null` meaning delete the file**.
Ignoring the `null` leaves an empty file behind in every project that uninstalls.

### Examples

```ts
const stripped = removeBlock(onDisk);
if (stripped === null) {
  await removeFileAndEmptyParents(absolute, projectRoot);
} else {
  await writeFileEnsuringDir(absolute, stripped);
}
```

From `deleteTracked` in the installer.

## Common mistakes

- **Treating `removeBlock`'s `null` as "nothing to do".** It means the opposite:
  the file is now empty and should be deleted.
- **Trimming or re-joining `upsertBlock`'s output before writing.** The installer
  hashes exactly what it writes; any extra normalisation makes the file look
  hand-edited on the next run and triggers a spurious conflict prompt.
- **Comparing `extractBlock` output to an untrimmed body.** `upsertBlock` trims;
  compare against `body.trimEnd()`, or normalise both sides as the installer does.
- **Calling these on a file the CLI owns outright.** Whole-file targets use
  `mode: 'file'` and never touch this module.

## Gotchas

- **CRLF.** These functions do not normalise line endings; the pattern tolerates
  `\r\n` when matching, but comparisons are the caller's job. The installer
  normalises before hashing so a git `core.autocrlf` checkout does not read as an
  edit.
- **The markers are public API.** They appear in users' files. Changing
  `BLOCK_START` or `BLOCK_END` orphans every block already written — the old
  region stops matching and a second one is appended.
- **First block wins.** If a file somehow contains two blocks, only the first is
  read and replaced.

## See also

- [Architecture](managed-block.architecture.md) — why this module exists
- [Functions](managed-block.functions.md) — how each function works inside
