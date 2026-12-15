## Why

The fourth audit (2026-12-15, whole codebase, `audit-round-49.md`) found one Must fix, five Should fix, two Nice to have and two Lean items. The user approved all ten for round 48 ("apply all 10").

1. (Must) BigInt, Symbol and NaN break or change a component read: `inspectedWindow.eval` returns by value, so a nested BigInt or Symbol makes Chrome answer "Object couldn't be returned by value" and the inspector stays blank without an error; NaN and Infinity arrive as `null` (`src/hook/debug-values.ts:329-331`, `src/hook/install.ts:895-897`; `tests/hook-value-preview.spec.ts:94` locks the raw value).
2. Open in editor takes the first copy of a function's text (`src/sidebar/source-locator.ts:96-106`): two components with the same short `detaching() { this.sub.dispose(); }` open the first one's file.
3. One surface stops the other's live values (`src/hook/watch.ts:16-56`): one watch per id, the first unwatch removes it for both the panel and the Elements pane, and the pane does not start its 500 ms poll.
4. The pre-hook keeps every stopped app alive forever, DevTools closed too (`src/prehook/prehook.ts:100-109`).
5. Two debounces never fire while values keep changing (`src/sidebar/components/inspector-view.ts:912-921` 150 ms, `src/panel/tabs/components-tab.ts:428-434` 100 ms) against the 100 ms stream batches: Reactivity and the tree freeze on busy apps.
6. An `undefined` argument builds broken eval code (`src/sidebar/sidebar-debug-host.ts:256-261`): `JSON.stringify(undefined)` leaves an empty slot, "SyntaxError: Unexpected token ','".
7. A broken source-map reference poisons lookups for the page (`src/sidebar/source-locator.ts:218-223`): `readDataUrl` and `new URL` run before the `try`, `mapFor` caches the rejected promise.
8. Decoded source maps use one JS array per segment (`src/shared/source-map.ts:91-102`), about 100 MB and more for 2 million segments, once per extension page.
9. The `setExpression` fallback in `src/devtools/devtools.ts:257-329` (about 70 lines, untested) is dead: `manifest.json` has `minimum_chrome_version` 111 and `ExtensionSidebarPane.setPage` is far older.
10. The hook's `getAllInfo` (`src/hook/install.ts:669-675`) is unused; one test only checks that it is not called.

Roadmap feature id: `codebase-audit-fixes` (roadmap "Next: round 48", item 2). Dependencies: runs after `dev-server-class-locate`, which also changes `src/sidebar/source-locator.ts`.

## What Changes

- Component reads and Evaluate send BigInt, Symbol, NaN, Infinity and -Infinity as their previews (`10n`, `Symbol(busy)`, `NaN`), so the inspector shows them and nothing breaks the eval answer.
- Open in editor returns no position for a function text found twice and falls back to the name lookup or the "Could not find" message instead of opening the wrong file.
- Live watches have owners per surface; a watch ends when its last owner unwatches.
- The pre-hook removes a stopped app's entry.
- The Reactivity reload and the tree reload are throttled (first change schedules, later changes do not push the timer back).
- `undefined` eval arguments become the literal `undefined`.
- A broken source-map reference gives an error for that script only.
- Decoded source maps keep one `Int32Array` per line.
- The `setExpression` fallback and `getAllInfo` are deleted.

No new permission, dependency or manifest change. The pre-hook stays at or under 3840 bytes.

Aurelia 1: findings 1, 2, 3, 5, 6, 7 and 8 apply to both versions and are tested on the v1 shapes too; 4 is Aurelia 2 only (`au-stopped`); 9 and 10 delete code.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-live-state`: BigInt, Symbol and non-finite reads; watch owners per surface.
- `component-inspector`: Evaluate results of those types.
- `component-source-navigation`: ambiguous function text, broken map references, compact decoded maps.
- `page-prehook`: stopped apps are removed.
- `reactivity-section`: the Data flow refresh is throttled.
- `component-tree-ui`: the tree reload is throttled.
- `plugin-api`: `undefined` arguments reach the page.

## Impact

- `src/hook/debug-values.ts`, `src/hook/install.ts` (Evaluate, `getAllInfo` removal), `src/hook/watch.ts`, `src/sidebar/devtools-shell.ts`, `src/panel/tabs/components-tab.ts`, `src/sidebar/components/inspector-view.ts`, `src/sidebar/sidebar-debug-host.ts` (`argumentSource`, watch calls with the surface), `src/sidebar/source-locator.ts`, `src/shared/source-map.ts`, `src/prehook/prehook.ts`, `src/devtools/devtools.ts`.
- Tests: `tests/hook-value-preview.spec.ts` (expects `'10n'`), watch, locator, source-map, prehook, inspector-view and components-tab throttle specs, debug-host argument spec; the `getAllInfo` test is deleted.
- Docs: guide Known limitations if they name these values, `openspec/specs`.
