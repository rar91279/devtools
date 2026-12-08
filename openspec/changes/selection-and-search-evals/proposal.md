## Why

Every component selection installs legacy property accessors on the view-model through an `attachPropertyWatchers` eval, and removes them again with `detachPropertyWatchers`, before `watchComponent` answers; on Aurelia 2 the watch then makes them useless. Property values are copied with an unbounded `JSON.parse(JSON.stringify(...))` in three places (the legacy watchers, the `getPropertySnapshot` eval string, `evaluateInComponentContext`), so a large or cyclic object costs a full stringify per change or answers `[Object]`. The Elements-pane search evals the whole tree on every keystroke (the input writes `searchQuery` twice, through `value.bind` and `input.trigger`), and on Aurelia 1 runs a full extraction through `hook.getComponentTree()`. Audit F8, F10 and the three serializers (`docs/team/audit-perf-memory.md`).

Roadmap feature id: `selection-and-search-evals` (roadmap "Next: round 23", item 2; backlog #143, #145, #156). Dependencies: `tree-change-cost` first (build order only).

## What Changes

- The shell asks `watchComponent` first and starts the legacy property watching and its poll only when the hook answers false (Aurelia 1, or a hook that cannot watch).
- One serializer: the legacy watchers, the property snapshot and Evaluate use `sanitizeForTransport` (depth 5, 30 keys, 50 items, cycles marked), as the Timeline and the watch already do. The snapshot eval calls a new hook method `getPropertySnapshot(key)` instead of carrying its own serializer.
- Elements search: an observable `searchQuery` and `searchQueryChanged()` run one search 150 ms after typing pauses (a timer, see design D3); `input.trigger` and `onSearchInput` go. Aurelia 1 search reads the v1 tree that `getComponentTreeV2()` already returns.
- Visible change: a huge object or array value shows its first 30 keys or 50 items with the existing "more" marks instead of the whole value (user decision 2026-12-07, default yes).

## v1 behaviour

Aurelia 1 selection keeps the legacy watchers and the 500 ms poll (watch answers false). Aurelia 1 search works as before, from the v1 tree.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-live-state`: ADDED "Watch before the fallback poll" and "Bounded property values".
- `elements-sidebar`: ADDED "Search runs once typing pauses".

## Impact

`src/sidebar/devtools-shell.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/components/component-search.ts|html`, `src/hook/property-watchers.ts`, `src/hook/install.ts`, `src/shared/types.ts` (`getPropertySnapshot` on the hook interface); unit tests; user guide and Antora sentence on bounded values. No permission, no dependency, no pre-hook bytes.
