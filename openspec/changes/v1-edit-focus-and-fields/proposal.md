## Why

Two Aurelia 1 rows from the round 51 UX review (`ux-51.md`), sent to the backlog because each needed a measurement first. The user rule "prefer Aurelia 1 items while any are open" puts them right after the defects (roadmap "Next: round 52", order 2). Feature ids: `component-inspector`, `component-tree-ui`; depends on `round-51-defects` only for build order (both touch `property-rows`/`property-list`).

- UX 8: on Aurelia 1, a keyboard edit (Enter, type, Enter) moves focus to `<body>`, and each edit announces "Tree updated, 35 components." (`components-tab.ts:547`), because the write makes the v1 tree refresh. A keyboard user loses their place after every edit.
- UX 21: Aurelia 1 shows a field `bindings: Array(5)` among Properties on every component. Who puts it on the view-model is not known yet; hiding it by name would also hide an app's own `bindings`.

## What Changes

- Measure on the v1 fixture why focus leaves the row after a committed edit (row objects rebuilt by the tree refresh, the property list re-rendered, or the editor's blur), fix it in the shared `property-list` code: after a committed keyboard edit the edited row has focus, on Aurelia 1 and 2.
- A tree refresh that follows the panel's own write within 1 s does not announce "Tree updated"; other tree changes still do.
- Measure where `bindings` comes from on Aurelia 1. If the framework sets it on every view-model (an own property it adds, the same object as the controller's view bindings), the hook leaves it out of Properties by identity, not by name; an app's own `bindings` stays. If it turns out to be app code in the fixture, nothing is hidden and the row is closed with the finding.

## Capabilities

### Modified Capabilities
- `component-inspector`: focus after a keyboard edit; Aurelia 1 framework `bindings` field.
- `component-tree-ui`: no announcement for a refresh caused by an own edit.

## Impact

`src/sidebar/components/property-list.ts`, `src/panel/tabs/components-tab.ts`, maybe `src/hook/v1.ts` / `src/hook/debug-values.ts`. No `types.ts` change expected. v1 is the target; v2 gets the same focus rule and must not regress.
