# Frontend architecture

> **Status: placeholder.** Everything below marked `TODO` is a template. Replace
> it with what is true in this repository before relying on it. An agent will
> treat this file as the source of truth for how the system works, so an
> incorrect entry is more dangerous than a missing one — delete what you cannot
> confirm.

This file answers **how the system works now**. Not why (that is `decisions/`),
not what you must do (that is `rules/`).

## Stack

<!-- TODO: framework, language, build tool, styling approach, test runner. Versions where they matter. -->

| Concern | Choice |
|---|---|
| Framework | TODO |
| Language | TODO |
| Build / dev server | TODO |
| Styling | TODO |
| Testing | TODO |
| Package manager | TODO |

## Folder layout

<!-- TODO: the real tree, two or three levels deep, with one line per entry saying what belongs there.
     An agent uses this to decide where a new file goes. Be specific about what does NOT belong. -->

```
src/
├── TODO/
└── TODO/
```

## Where shared code lives

Agents need to know exactly where to look before creating something new.
This is the list they search first.

| Kind | Location | Notes |
|---|---|---|
| Shared UI components | TODO | |
| Feature-local components | TODO | |
| Hooks / composables | TODO | |
| Utilities | TODO | |
| Types | TODO | |
| API clients | TODO | |

## Component model

<!-- TODO: How are components organised? Answer at least:
     - What makes a component "shared" rather than feature-local?
     - How does a feature-local component get promoted to shared?
     - Are there presentational/container conventions?
     - How are variants expressed - props, composition, separate components? -->

TODO

## State

<!-- TODO: Where does state live and how is it decided? Answer at least:
     - Local component state: when is it enough?
     - Shared client state: what tool, what lives in it?
     - Server state / caching: what tool, what are the cache keys?
     - URL state: what belongs in the URL?
     - What must never go into global state? -->

TODO

## Data flow

<!-- TODO: Trace one real request end to end. This single worked example is worth
     more to an agent than three paragraphs of description. -->

```
TODO: user action -> ? -> ? -> API -> ? -> render
```

## Boundaries

<!-- TODO: What does the frontend own and what does it not? For example:
     - business rules that live server-side and must not be re-implemented here
     - which validation is duplicated on purpose, and which is not
     - what the frontend is allowed to assume about API responses -->

TODO

## Dependency rules

<!-- TODO: which layers may import which. State the ones that are enforced by
     lint config separately from the ones that are convention only. -->

- TODO: e.g. `features/*` may import from `shared/*`, never the reverse.
- TODO: e.g. no cross-feature imports; extract to `shared/` instead.

## Known rough edges

<!-- TODO: the parts that are inconsistent, mid-migration, or that a newcomer
     will otherwise "fix" in the wrong direction. This section prevents an agent
     from confidently propagating a pattern you are trying to retire. -->

- TODO
