## Why

After a page reload (F5, a full navigation, a dev-server full reload) the Components tab starts with nothing selected, so the user searches for the same component again. React DevTools and Vue DevTools 9 restore the selection. Checked against the code (2026-12-06): `ComponentsTab` keys the selection by per-instance id (`aui-N`), which a new document never reuses, and `onPageNavigated` only re-reads the tree.

Roadmap feature id: `keep-selection-on-reload` (roadmap "Next: round 14", item 3; architecture §20 R14-3).
Dependencies: item 1 `round-13-leftovers` (same `pendingSelection` code).

## What Changes

- The Components tab remembers the selected component's path of names (`app > nav-bar > user-card[2]`) and after a new document selects the same path again, or its closest ancestor that is still there.
- Exact match: only the live region says so. Ancestor: one line at the top of the inspector says which component was not found.
- Panel only; the Elements pane follows Chrome's own selection. Only new documents; a hot module reload and in-page route changes keep today's behaviour.

Aurelia 1: same behaviour (names from the v1 tree).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED "Selection is restored after a reload", "Closest ancestor when the component is gone".

## Impact

`src/panel/tabs/components-tab.ts|html`, new pure helper `src/panel/tabs/selection-path.ts`, `src/sidebar/components/inspector-view.html` (note slot), `src/sidebar/sidebar-app.css`, `e2e/tests/panel-components.spec.ts`, specs, user guide "Component tree", Antora `components.adoc`.
