## Why

A read-only audit (2026-12-13, group B) found panel state that drifts from the page:
- Audit 2: the Components tab's `selectedId` (`src/panel/tabs/components-tab.ts`) is set only when a tree row is chosen and is read first by `selectedKey`. It is never cleared, so the tree highlight, breadcrumb and Select parent stay on the old component after an Elements pick, after opening a custom-attribute row, and after a reload with nothing restored (ids restart at `aui-1`, so it can even point at a different component).
- Audit 8: the Store tab computes `const missing = payload.index - last.index - 1 || dropped;` (`store-tab.ts`), where `dropped` counts dropped stream events of every kind, so it shows a false "N actions not recorded". `trim()` never trims `notes`, so they grow without bound.
- Audit 9: the Sources pane keeps `componentId` across a page reload (`src/sources/sources-app.ts`) and then shows the new page's component with the same id.

Roadmap feature id: `audit-panel-state` (roadmap "Next: round 37", item 2). Dependencies: none.

## What Changes

- `selectedId` is cleared when the shell selection changes to another component and when a restore after reload finds nothing.
- The missing count comes from store indices only; notes older than the first kept record are trimmed with the records.
- The Sources pane clears its component on navigation.

Aurelia 1 first in the e2e checks.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: the tree selection follows the inspected component.
- `store-tab`: honest missing-action count; notes trimmed with records.
- `sources-sidebar`: no stale component after navigation.

## Impact

`src/panel/tabs/components-tab.ts`, `src/panel/tabs/store-tab.ts`, `src/sources/sources-app.ts`, `tests/components-tab*.spec.ts`, `tests/store-tab.spec.ts`, `tests/sources-app.spec.ts` (or the existing Sources spec). No hook, manifest, permission or dependency change.
