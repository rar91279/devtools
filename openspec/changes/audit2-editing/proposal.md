## Why

The second read-only audit (2026-12-14, `audit-round-39.md`, change `audit2-editing`) found four editing defects in the shared inspector:
- Audit 1 (MUST): blur commits an unchanged edit with a stale type. `commitEdit` in `src/sidebar/components/property-list.ts` converts with `property.type` and writes even when the text did not change; `applyPushedValue` and the shell's `refreshSelectedValues` / `applyPropertyPush` / `onPropertyChanges` (`src/sidebar/devtools-shell.ts`) update `value` but never `type` (the hook push payload in `src/hook/watch.ts` has no type). With `selectedName = ''` and the app later setting `null`, a click on the value and a click away writes the string `"null"` to the page.
- Audit 10: a BigInt edit of empty text writes `0n` (`BigInt('')`), and invalid text returns `applied: false` with no message.
- Audit 19: the expression result (`expressionResult`, `expressionError`, `resultExpression` in `src/sidebar/components/inspector-view.ts`) survives a component change, and an answer that arrives after the component changed is shown for the new one.
- Audit 20: the add-form anchor in `addFromMenu` compares path segments by identity (`r.path[i] === key`); Map-entry segments are rebuilt on each read, so the form anchors on the parent instead of after the last child.

Roadmap feature id: `audit2-editing` (roadmap "Next: round 39", item 1). Dependencies: none.

## What Changes

- Blur, Enter or Tab with the editor's text unchanged writes nothing.
- A pushed primitive value also sets the row's type.
- An empty or invalid BigInt shows "Enter a whole number" and writes nothing.
- The expression result and error are cleared when the inspected component changes; an answer for an earlier component is dropped.
- The add form anchors after the parent's last child also for Map-entry paths.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-live-state`: unchanged edits write nothing; pushes update the type; BigInt edit errors; add-form anchor by path value.
- `component-inspector`: the Evaluate result belongs to one component.

## Impact

`src/sidebar/components/property-list.ts`, `src/sidebar/devtools-shell.ts`, `src/sidebar/components/inspector-view.ts`, tests `tests/property-list*.spec.ts`, `tests/devtools-shell*.spec.ts`, `tests/inspector-view*.spec.ts`. Sidebar only: no hook, pre-hook, manifest, permission or dependency change. Aurelia 1 and 2 alike.
