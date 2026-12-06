## Why

When a page hangs on "loading", the user cannot tell which component is still waiting: an `async binding()` or `loading()` that never settles leaves the component and all its ancestors half-activated, and nothing in the panel shows it. The hook already wraps `Controller.activate` for the Timeline and the Profiler and sees the returned promise, so it can mark activations that have not settled and say how long they have waited (`backlog.md` deferred-round-3 #1). `promise.bind` blocks have the same question ("which branch is showing?").

Roadmap feature id: `pending-activations` (roadmap "Next: round 9", item 2; architecture §15 R9-2).
Dependencies: `timeline-recording` (the lifecycle wrapper), `component-tree`, `component-tree-ui`, `component-inspector`; round 8 `toolbar-consistency` (the Components toolbar order the new toggle joins).

## What Changes

- The hook tracks activations that return a promise while a DevTools surface streams, and reports those pending for at least 500 ms.
- Tree rows get a "pending <s> s" badge (or "pending" when the start is unknown); `promise` template controller rows get "pending", "resolved" or "rejected".
- The Components toolbar gets a "Pending only" toggle that shows pending rows and their ancestors.
- The inspector says how long the selected component has waited and which pending child it waits for.
- Aurelia 2 only; on Aurelia 1 the toggle is disabled with "Pending activations need Aurelia 2.".

Out of scope: router `canLoad`/`loading` without a component, Aurelia 1 router activation, forcing branches (backlog #6), a Timeline row for slow activations.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree`: ADDED pending activation tracking and `promise` branch state in the snapshot.
- `component-tree-ui`: ADDED pending and branch badges, "Pending only" toggle.
- `component-inspector`: ADDED activation pending line.

## Impact

- Hook: `timeline.ts` lifecycle wrapper (pending map, `gate.pending`), `tree.ts` (`pendingSince`, `pending`, `branch`), `install.ts` (streaming switches `gate.pending`; events `activations-pending`, `activation-settled`).
- `types.ts`: `ComponentNode.pendingSince?: number`, `pending?: true`, `branch?: 'pending' | 'resolved' | 'rejected'`; event payloads `ActivationsPendingPayload { items: { componentId: string; since: number }[] }`, `ActivationSettledPayload { componentId: string; after: number }`.
- `components-tab.ts|html` (badges, toggle, 1 s ticker), `tree-view.ts` (filter keeps ancestors), `inspector-view.ts|html`.
- Fixture: new `slow-panel` component and a `promise.bind` block in the v2 fixture (no package).
- Tests: hook specs, `components-tab`, `tree-view`, `inspector-view` unit specs; e2e `panel-components-live.spec.ts`.
- No new dependency, no manifest change.
