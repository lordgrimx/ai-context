# Frontend decisions

Settled technical decisions and the reasoning behind them. One entry per
decision, newest at the top, using [`TEMPLATE.md`](TEMPLATE.md).

## Why this file exists

Without it, every agent session re-opens the same arguments: which state library,
where validation lives, whether to add another wrapper. The answers get
re-derived slightly differently each time, and the codebase drifts.

## How an agent must use this file

1. **Read before designing.** If a decision covers your task, follow it.
2. **Never silently override.** If the task requires contradicting a recorded
   decision, say so explicitly, name the decision, and ask. Working around a
   decision without mentioning it is the failure this file exists to prevent.
3. **Do not add a decision for every choice.** A decision is worth recording only
   if reversing it would be expensive, or if you expect to be asked "why?" again.
   Trivia belongs in the code.
4. **Superseding, not deleting.** When a decision changes, mark the old one
   `Superseded by` and add a new entry. The history is why future sessions trust
   the file.

## Status values

| Status | Meaning |
|---|---|
| `Accepted` | In force. Follow it. |
| `Superseded` | Replaced. Kept for the reasoning; do not follow it. |
| `Proposed` | Under discussion. Do not act on it yet. |

---

> **Status: placeholder.** The entry below is an example showing the expected
> shape. Replace it with your project's real decisions. Start with the three or
> four you are most tired of re-explaining.

## FE-0001 — Example: colocate feature state, lift only when shared

**Status:** Accepted
**Date:** TODO

**Decision**
State starts inside the component that uses it and is lifted only when a second
component genuinely needs it. Nothing goes into the global store by default.

**Context**
Global-by-default made every screen depend on store shape, so unrelated features
broke when a slice was reshaped, and nothing could be tested in isolation.

**Alternatives considered**
- *Everything in a global store.* Uniform and easy to explain, but couples
  unrelated features and makes the store the blast radius for every change.
- *Context per feature.* Avoids the global store, but multiplies providers and
  re-render surprises for state that only ever had one consumer.

**Consequences**
- Some state has to be lifted later, which is a real but small cost.
- Global store stays small enough to reason about.
- New components are testable without a provider wrapper.

**Applies to**
All frontend feature code.
