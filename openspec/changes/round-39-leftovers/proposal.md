## Why

The round 39 QA did not pass on two defects, both from round 39 changes:
1. `audit2-panel`, finding 12 (`3b397349`): `selectComponentByKey` (`src/sidebar/sidebar-debug-host.ts`) drops the answer for an earlier tree click once a later click was sent. That answer is what records the console reference (`onElementPicked` → `watchSelected` → `selectConsoleReference`), so clicking `counter` and then `app` quickly leaves `counter` out of `$au1`. This breaks console-references "Two selections fill two slots"; `console-references-devtools` "panel selections fill $auN" fails 3 of 6 alone on HEAD and passes 6 of 6 on the round 38 build `f2d320f2`.
2. `audit2-hook-values`, finding 15 (`b7f9a6ad`): `getControllerBindings` now finds Aurelia 2 `controller.bindings`, so `component-info.ts` adds its made-up `bindings: Array(n)` row to Properties on every Aurelia 2 component. No spec or doc names this row, and seven docs screenshots change because of it. The user decided: hide it on Aurelia 2 ("start round 40, hide bindings row on v2").

After both fixes the five round 39 changes are archived (their QA failed only on these two defects).

Roadmap feature id: `round-39-leftovers` (roadmap "Next: round 40", item 1). Dependencies: none.

## What Changes

- The selection eval records the console reference in the page as soon as it finds the component, so every click reaches the slots in click order. The panel still drops a superseded answer and shows only the last choice.
- The Aurelia 2 branch of the component info no longer adds the `bindings` row to Properties. Aurelia 1 keeps it. The Aurelia 2 expression hints on property rows stay.
- Archive `audit2-hook-inspect`, `audit2-hook-values`, `audit2-editing`, `audit2-panel` and `audit2-source-maps`.

Aurelia 1 first: (b) is checked on the Aurelia 1 fixture first (row kept), then Aurelia 2.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `console-references`: a selection that a later one supersedes still fills its console slot.
- `component-inspector`: Aurelia 2 Properties show no made-up `bindings` row.

## Impact

`src/sidebar/sidebar-debug-host.ts` (`selectComponentByKey` eval), `src/hook/component-info.ts` (Aurelia 2 branch), `tests/sidebar-debug-host.spec.ts`, a hook component-info spec (`tests/hook-*.spec.ts`), `e2e/tests/console-references-devtools.spec.ts` (run only). Docs screenshots must stay as in round 38. No new dependency, permission or manifest change; the pre-hook unchanged (3753 bytes, at most 3840).
