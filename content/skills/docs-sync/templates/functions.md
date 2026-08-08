---
title: <file name> functions
kind: functions
source: <project-relative/path/to/file.ts>
summary: <one sentence>
related: <comma-separated source paths>
---

# `<path/to/file.ts>` — functions

One section per exported function, then private ones with real logic. Skip
one-line wrappers.

---

## `functionName`

```ts
export function functionName(param: Type, options?: Options): ReturnType
```

**Purpose**
<One or two sentences.>

**Why it is written this way**
<The design choice inside the function — why this approach over the obvious
alternative. Often the most valuable line on the page.>

**Algorithm**

1. <Step.>
2. <Step, with the branch and what each side means.>
3. <Step.>

**Methods and APIs used**

| Call | Why this one |
|---|---|
| `<api>` | <reason> |

**Called from**

| Location | Why |
|---|---|
| [`path/to/caller.ts:42`](../path/to/caller.functions.md) | <what the caller is achieving> |

<Search for the symbol AND the import path — a re-export hides from one search.
If you could not verify a call site, write "not verified" rather than guessing.>

**Dependencies**

- <import or module it relies on>
- <filesystem, network or shared state it touches — or "pure: no side effects">

**Edge cases and failure modes**

- <empty input / missing file / failed call → what happens>

---
