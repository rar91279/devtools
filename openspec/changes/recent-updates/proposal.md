## Why

"Flash components on update" shows that a component updated and how often (`×N`), but not why. To find the cause the user reads the template and guesses which binding wrote to the page. The update highlighter already sees every `updateTarget` call with its binding, so it can keep the last few and say which target and expression changed (`backlog.md` deferred-round-3 #2, "why did this update").

Roadmap feature id: `recent-updates` (roadmap "Next: round 9", item 1; architecture §15 R9-1).
Dependencies: `update-highlighting` (the `updateTarget` gate and per-component counts), `component-inspector`, `component-tree-ui`; round 8 complete (`inspector-links` adds inspector sections).

## What Changes

- While "Flash components on update" is on, the hook keeps the last 20 updates per component (time and binding, no values) and describes them on request: target (`input.value`, `text`, `user-card.user`) and expression (`user.name`).
- The inspector gets a "Recent updates" section, newest first, refreshed when the selected component's count changes.
- The tree's `×N` badge title names the last update.
- Aurelia 1 shows "needs Aurelia 2" with a way to the Timeline.

Out of scope: old and new values, activations (item 2 `pending-activations`), per-binding counts, the Elements pane's tree (it has none).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-update-highlighting`: ADDED recent updates per component.
- `component-inspector`: ADDED Recent updates section.
- `component-tree-ui`: ADDED last update in the count badge title.

## Impact

- Hook: `src/hook/updates.ts` (ring per component, `recent(id)`), `install.ts` (`getRecentUpdates`, uses `unparseExpression`).
- `types.ts`: `RecentUpdate { t: number; target: string; expression: string }`; hook API `getRecentUpdates?(componentId): RecentUpdate[] | HookCallError`.
- `sidebar-debug-host.ts`: `getRecentUpdates(componentId)`.
- `inspector-view.ts|html` (section), `components-tab.ts` (`countBadge` title), `sidebar-app.css`.
- Tests: `updates` hook spec, `inspector-view`, `components-tab` unit specs; e2e `update-highlighting-devtools.spec.ts`.
- No new dependency, no manifest change.
