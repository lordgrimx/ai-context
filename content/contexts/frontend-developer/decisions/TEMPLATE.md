# Decision template

Copy this into `decisions.md`, above the existing entries. Keep the numbering
sequential and never reuse a retired number — other files reference them by id.

```markdown
## FE-000N — <short imperative summary of what was decided>

**Status:** Accepted | Superseded by FE-000M | Proposed
**Date:** YYYY-MM-DD

**Decision**
What is now true, in one or two sentences. Written as a rule someone can follow
without reading the rest of the entry.

**Context**
What problem forced this choice? What was happening before? This is the section
future readers actually need — a decision without its problem is unreviewable.

**Alternatives considered**
- *<Option>* — why it was rejected. One line each.
- *<Option>* — why it was rejected.

Only list alternatives that were genuinely plausible. An entry that lists a
strawman to make the chosen option look good is worse than listing nothing.

**Consequences**
- What becomes easier.
- What becomes harder. Be honest here; this is the section that tells a future
  reader when the decision has stopped paying for itself.
- What has to change elsewhere as a result.

**Applies to**
Which parts of the codebase this governs. If it is narrower than "all frontend
code", say so, or people will over-apply it.
```

## Guidance

**Write it when the decision is made, not later.** The reasoning is only accurate
while it is fresh. A decision reconstructed three months on is a rationalisation.

**One decision per entry.** If you need "and" in the summary line, it is two.

**Record the rejected options.** Most of the value is here. Without them the next
person re-evaluates the same alternatives from scratch — which is exactly what
this folder exists to stop.

**Do not record what the code already says.** "We use TypeScript" is visible in
`package.json`. "We do not use `any` even at API boundaries, because X" is a
decision.
