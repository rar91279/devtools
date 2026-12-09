## Why

On a large tree every Components search in one panel takes longer than the one before: on the v2 fixture's `?many=1000` page seven searches grow from about 250 ms to about 550 ms (round 28 `tree-stars-and-qualifiers` build note, before and after that change), and a single search costs 300-400 ms. Search is the tree's most used action, and a cost that grows with use points at something kept in memory.

Roadmap feature id: `components-search-cost` (roadmap "Next: round 29", item 1). Dependencies: `round-28-leftovers` first (build order only).

## What Changes

- Measure the seven-search series and take two panel heap snapshots (after search 1 and search 7) on the starting commit; name what grows.
- Fix the cause with a failing unit test first.
- Cut per-search work spent on rows that end up hidden or are not rendered (row objects, label slices and `aria-label` strings for every node; observation of the getter-built match list).
- What matches, the debounce, keyboard steps, the virtual window and the Router tab's Find stay as they are.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED "Search cost stays flat".

## Impact

`src/sidebar/components/tree-view.ts` (`refresh`, `flatten`, `matchIds`, `windowRows`), `src/panel/tabs/components-tab.ts` (`searchMatches`, `filterChanged`), possibly `src/panel/tabs/router-tab.ts` (reads `matchIds`), unit tests for both, an e2e on `?many=1000` beside `tree-virtualisation-devtools.spec.ts`. Shared by the panel tree, the Elements pane search, the Router tab and the Messaging tree. No hook code, no permission, dependency or pre-hook byte; not a recording path.
