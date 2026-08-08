---
title: <file name> usage
kind: usage
source: <project-relative/path/to/file.ts>
summary: <one sentence>
related: <comma-separated source paths>
---

# `<path/to/file.ts>` — usage

## Import

```ts
import { functionName } from '<path>';
```

## Minimal example

```ts
<The smallest call that does something real. Must run as written.>
```

## `functionName`

### Parameters

| Name | Type | Required | Default | Meaning |
|---|---|---|---|---|
| `param` | `Type` | yes | — | <what it is for> |
| `options.flag` | `boolean` | no | `false` | <what it changes> |

### Returns

```ts
<ReturnType shape>
```

<What the caller is expected to do with it. If the return is ignored by most
callers, say that — it tells the reader what the function is really for.>

### Examples

```ts
<Taken from a real call site in this codebase, simplified. Not invented.>
```

<One sentence on what this example achieves and where it came from.>

## Common mistakes

- <Misuse that typechecks but is wrong, and what to do instead.>

## Gotchas

- <Ordering requirement, side effect, or something that must be called first.>

## See also

- [Architecture](<file>.architecture.md) — why this module exists
- [Functions](<file>.functions.md) — how it works inside
