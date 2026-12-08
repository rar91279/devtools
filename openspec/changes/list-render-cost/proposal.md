## Why

The Messaging, Timeline and Store list getters iterate up to 5000 items through the observation proxy, subscribe to every element property, and run in full again for every getter that reads them (counts, tab stops, empty states). The property list rebuilds every row view whenever one property changes, so a property that ticks ten times a second rebuilds the whole list ten times a second. The inspector copies and reverses its whole error list on every change and lets it grow without a cap while one component stays selected. Audit F12 and F14 (`docs/team/audit-perf-memory.md`) and backlog #158.

Roadmap feature id: `list-render-cost` (roadmap "Next: round 23", item 5; backlog #147, #149, #158). Dependencies: `store-state-budget` and `messages-pull-on-event` first (they edit the same tab files); `timeline-virtual-list` after it (virtualises the cached `visibleItems`).

## What Changes

- `@computed` with explicit dependencies on the list getters and the list-shaped getters they feed: Messaging `messageRows`, `entries`, `treeItems`; Timeline `visibleItems`, `chips`; Store `rows`, `marks`. Getters that read them (`messageCountText`, `noMessageMatches`, `messageTabStop`, `noMatches`, `tabStopId`, `selected`) read the cached value. Also computed: Messaging `selectedMessage`, Store `selected`. `isFrameworkEntry` reads a `Set` of framework names built once per snapshot.
- Property list: `rows` hands back the previous row object when nothing about the row changed, so the repeat keeps its view and one changed property replaces one row (no `key:`; see design D3 as built).
- Inspector errors: kept newest first on append, capped at 200 (the hook's error log capacity).
- No visible change.

## v1 behaviour

Unchanged; the same panel code serves both versions.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Errors section keeps the newest 200".
- `component-live-state`: ADDED "One changed property re-renders one row".

## Impact

`src/panel/tabs/messaging-tab.ts`, `timeline-tab.ts`, `store-tab.ts`, `src/sidebar/components/property-list.ts|html`, `src/sidebar/components/inspector-view.ts`; unit tests. No permission, dependency or pre-hook byte; `computed` comes from the installed `@aurelia/runtime` 2.0.0-rc.2 (no new dependency).
