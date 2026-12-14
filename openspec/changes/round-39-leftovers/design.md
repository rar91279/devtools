## Context

Round 39 QA report (HEAD `b9fa69c9`, QA commit `81318ef9`) and code read on 2026-12-14:
- `selectComponentByKey` (`src/sidebar/sidebar-debug-host.ts`, about line 1000) increments `selectSeq` and calls `consumer.onElementPicked(info)` only when `seq === this.selectSeq` (round 39 `3b397349`, spec component-tree-ui "The last tree choice wins").
- The console reference is recorded only from the panel: `DevtoolsShell.onElementPicked` → `watchSelected(id)` → `debugHost.selectConsoleReference(id)` → hook `consoleRefs.select(id)` (`src/hook/console-refs.ts`). A dropped answer therefore records nothing.
- `chrome.devtools.inspectedWindow.eval` runs the evals in the page in the order they are sent.
- `src/hook/component-info.ts` adds `{ name: 'bindings' }` from `getControllerBindings(controller)` in the Aurelia 2 branch (`controller.definition && controller.viewModel`, about line 310) and in the two Aurelia 1 branches (about lines 378 and 437). Before `b7f9a6ad`, `getControllerBindings` found no Aurelia 2 bindings, so the Aurelia 2 row never showed. The Aurelia 2 expression hints come from `extractInterpolationMap(controller)`, not from this row.

## Goals / Non-Goals

**Goals:**
- Quick tree clicks fill `$au0..$au4` in click order (selecting `counter` then `app` gives `$au0` = `app`, `$au1` = `counter`).
- The inspector still shows only the last choice (finding 12 holds).
- Aurelia 2 Properties show no `bindings` row; Aurelia 1 unchanged; the Aurelia 2 expression hints stay.

**Non-Goals:**
- Changing `getControllerBindings` or the Template section.
- Changing the Aurelia 1 rows or the Aurelia 2 `instructions` row.

## Decisions

D1. Record in the page, inside the selection eval. When the eval finds the component, it calls `hook.selectConsoleReference?.(info.instanceId || targetKey)` before it returns. The page runs the evals in click order, so the slots follow the clicks no matter which answer the panel keeps. The kept answer's `watchSelected` then calls `selectConsoleReference` for the same id again, which is already `$au0` and changes no slot (console-references "Refreshing the same selection does not reorder"), and returns the slots the inspector shows.
- Rejected: recording from the panel for a dropped answer. It arrives after the later click's record and would put the earlier component in `$au0`.
- Rejected: removing the sequence check. It reopens finding 12.

D2. Delete the `bindings` row block from the Aurelia 2 branch of `extractControllerInfoCore`. The two Aurelia 1 blocks stay. Removing code costs nothing at run time and drops one `getControllerBindings` walk per Aurelia 2 inspection.

## Risks / Trade-offs

- D1 records one console reference per click even for a click the inspector never shows; that is what the console-references spec asks for (every selection fills a slot).
- D1 runs for every caller of `selectComponentByKey` (tree, search, Elements pane re-selection, Sources pane). Each of these is a selection the user made, so each filling a slot matches the spec; the repeat record by `watchSelected` is a no-op.
- D2: a user who read Aurelia 2 bindings from that row since round 39 loses it; the row was never documented and the Template section shows the bindings with their expressions.

## Results

- D2 in `ae72d143`: `tests/hook-bindings-row.spec.ts` (real Aurelia 2 fixture: no `bindings` row, `firstName` keeps its hint `firstName`; Aurelia 1 controller keeps the row) failed first, passes now; `hook-template-tags` and `hook-declared-in` pass.
- D1 in `ba6ffd4e`: new unit test "records the console reference in the page for every choice" failed first, passes now; finding 12 test unchanged; `tests/sidebar-debug-host.spec.ts` 256/256.
- E2E: `console-references-devtools` "panel selections fill $auN" 10/10 alone; whole spec 21/21 with `--repeat-each=3`; inspector, inspector-layout, inspector-links, hook-console-refs, hook-value-preview, components and panel-components pass. One run of "log actions" failed under a six-spec run and passed alone and in all repeats.
- Docs screenshots: all round 38 images came back with only font anti-aliasing or VM-number noise and were reverted, except `force-branch.png`: the round 38 image already showed `bindings: Array(1)` on the promise template controller (9 instead of 10 Properties now), so it was refreshed in `6e681996` and the scenario was reworded.
- Build: `dist/build/prehook.js` 3753 bytes, `dist/build/hook.js` 235871 bytes.
