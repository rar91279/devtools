## Why

Redux DevTools users cannot find one entity among hundreds in the state (redux-devtools #989, 12 👍, a user built a jsonpath search that needs eval) and have asked for the size of each part of the state since 2017 (#341, 22 👍; workarounds: a size middleware, `object-sizeof`). Our Store tab filters actions but the State tree has no find and no size. Critique complaints 6 and 7, proposal P5 of `docs/team/tool-critique-round-17.md`.

Roadmap feature id: `find-in-state` (roadmap "Next: round 17", item 5; architecture §23 R17-5).
Dependencies: `big-values-in-groups` (groups in the State tree).

## What Changes

- A field "Find in state" above the State tree finds keys and values (plain text, case-insensitive), shows only the matching rows with their ancestors, marks the matches and counts them.
- A line "State size: … Largest: …" gives the state's JSON size and its three largest top-level keys.

Aurelia 1: works the same (`aurelia-store` states are shown the same way).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `store-tab`: ADDED "Find in state", "Find in state results", "State size".

## Impact

`src/sidebar/store-format.ts` (pure find and size helpers), `src/panel/tabs/store-tab.ts|html|css`, the tree-search match style reused, unit tests for the helpers and the Store tab, one Store e2e. User guide "Store tab"; Antora `store.adoc`.
