## Why

Second half of `backlog.md` round-8 candidate 4 (`ux-audit-round-7.md` finding 4), split from `inspector-links` so each fits one session. In the Timeline, a DOM event row names its target (`button.save`) but cannot show it, and a navigation row names a path but cannot open the Router. In the Store, an action cannot be found in the Timeline although the Timeline recorded what happened around it.

Roadmap feature id: `timeline-store-links` (roadmap "Next: round 8", item 3; architecture §14 R8-3).
Dependencies: round 7 `cross-panel-links` (shell routing, `<stack-trace>` detail layout), `plain-words` (glossary, Ctrl+L), item 2 `inspector-links` (`router-tab` selection helpers), `timeline-recording`, `timeline-tab-ui`, `store-tab`, `panel-router-tab`.

## What Changes

- **Event target to Elements.** The hook keeps a `WeakRef` to the target element of each recorded DOM event row (dropped with the row). The Timeline detail's target line gets "Reveal in Elements".
- **Navigation rows to the Router.** The detail of a navigation row gets "Show in Router": the Router's History view with the same navigation selected, else the Routes view with the route matching the row's path.
- **Store action to the Timeline.** The Store's selected action gets "Show in Timeline": the Timeline selects the row closest in time to the action (within 1 s). The store records times on the Timeline's clock.
- Aurelia 1: navigation rows (history and page-load rows) and the Store link work; DOM event rows are recorded on Aurelia 2 only, so their Reveal link is Aurelia 2 only.

Out of scope: a Store layer in the Timeline; links from Timeline rows to the Store; event targets that are not elements (window, document); the Messaging tab.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: ADDED weak target references per DOM event row; store times on the Timeline clock.
- `timeline-tab-ui`: ADDED Reveal in Elements for the event target, Show in Router for navigation rows, showing a moment from another tab.
- `store-tab`: ADDED Show in Timeline.
- `panel-router-tab`: ADDED showing a navigation from another tab.

## Impact

- Hook: `src/hook/timeline.ts` (`targets: Map<rowId, WeakRef<Element>>`, pruned with the buffer and on clear), new `getTimelineTarget(rowId)`; `install.ts` passes the Timeline clock to `createStoreInspector`.
- `sidebar-debug-host.ts` (`revealTimelineTarget`), `timeline-tab.ts|html` (`showMoment`), `store-tab.ts|html`, `router-tab.ts` (`showNavigation`), `panel-app.ts` (`showNavigation`, `showTimelineAt`).
- Tests: `tests/timeline.spec.ts` (hook), tab unit specs; e2e `timeline.spec.ts`, `store-devtools.spec.ts`, `router-devtools.spec.ts`.
- No new dependency, no manifest change.
