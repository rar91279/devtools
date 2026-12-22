## Context

HEAD `c494507b`. `grep -rn "addEventListener('keydown'" src/panel src/sidebar`: capture already in `panel-app.ts:584`, `messaging-tab.ts:258`, `router-tab.ts:268`, `devtools-shell.ts:194` and `profiler-waterfall.ts:267` (document capture, drag keys). Bubble: `memory-tab.ts:192`, `profiler-tab.ts:203`, `timeline-tab.ts:317`, `inspector-view.ts:632`, `property-list.ts:188`.

What each acts on at HEAD:
- Timeline `onWindowKeydown`: Ctrl/Cmd+E (record, Shift: reload and record) and Ctrl/Cmd+L (clear) when focus is outside the tab; inside the tab the tab root's own `keydown` (`onKeydown`) handles them and Ctrl/Cmd+F.
- Profiler: Clear (when not recording), Find (when the filter is shown), Ctrl/Cmd+E (record, Shift: reload and profile).
- Memory: Clear, Ctrl/Cmd+E (creations).
- Inspector `onShortcut`: Alt+Shift+O (open in editor), the log shortcut, Alt+E, Alt+O, Alt+S; ignores events in editable fields; leaves a focused property row to the property list.
- Property list: the log shortcut on a focused row.

The round 87 Router fix and its unit test pattern: `openspec/changes/archive/2026-12-22-slow-runner-flakes/design.md` item 1 (a `document` listener stands in for the forwarder and sees only keys the tab does not act on).

## Verify first

1. Read which keys Chrome's extension keyboard forwarder forwards (Chrome DevTools front end `ExtensionServer` / the extension API's `forwardKeyboardEvent`: it forwards keys with Ctrl/Cmd or Alt, and function keys, that are not `defaultPrevented`). Note the answer in the Results; if `defaultPrevented` alone already stops forwarding, each listener's `preventDefault` timing is the real issue, and capture plus `stopPropagation` is still the fix that does not depend on order.
2. For the inspector and the property list: both run on the same `window`. Check that in capture order the property list still wins on a focused row (the inspector skips `.property-row`) and that the inspector's `event.defaultPrevented` check still sees the property list's `preventDefault`.
3. Timeline: with capture on `window`, the window listener runs before the tab root's `onKeydown`; keep the "focus inside the tab" early return so a key is handled once.

## Decisions

**D1 Same fix as the Router tab.** `addEventListener('keydown', handler, true)` and the matching `removeEventListener(..., true)`; call `event.stopPropagation()` next to each `preventDefault()` the handler already makes, so only handled keys stop. Unhandled keys pass on to the forwarder as before (DevTools shortcuts keep working).

**D2 Unit tests first.** Per listener: a `document` keydown listener records what reaches it; a handled shortcut does not reach it, an unhandled one does. Plus the existing shortcut tests stay green.

**D3 E2E.** In the existing real-DevTools specs of the Timeline, Profiler and Memory tabs: Ctrl+F (where the tab has a find field) and Ctrl+E focus or act in the tab, and the DevTools Find bar does not open, following `router-devtools.spec.ts:174`. Written by the developer, run by QA headless, `HEADED=1` and `SLOW=4`.

## Copy

None.

## Risks

- A key that DevTools users expect to reach DevTools while the Aurelia panel has focus (for example Ctrl+F when a tab has no find field): only keys the handler acts on are stopped, so those still reach DevTools.

## Results

**Verify 1, the forwarder.** The DevTools front end's extension API (`ExtensionAPI.ts`, `forwardKeyboardEvent`) adds one `keydown` listener on the extension page's `document` in the bubble phase. It skips an unmodified key while a text field has focus, builds a key code from the key and Shift/Ctrl/Alt/Meta, and forwards only codes in the set DevTools hands it (its own registered shortcuts, for example Ctrl+F, Ctrl+` and Esc), calling `preventDefault` itself. It does not check `defaultPrevented`, so a `preventDefault` earlier in the path does not stop forwarding; only stopping the propagation before `document` does. This is read from the front end source, not observed in this session: QA's real-DevTools runs below are the check. It also explains why the Timeline's Ctrl+F inside the tab (handled on the tab root in the bubble phase, without `stopPropagation`) could reach DevTools as well, so the Timeline's window listener now handles Record, Clear and Find inside the tab too.

**Verify 2, inspector and property list.** Both listen on `window` in the capture phase. `stopPropagation` does not stop other listeners on the same target, so whichever of the two runs first, the other still runs: the inspector returns early on a focused `.property-row` (and on `defaultPrevented`), and the property list logs the row. Unit: "keeps the shortcuts it runs away from the DevTools keyboard forwarder on document" in `tests/inspector-view.spec.ts` logs the row once, then the component once from outside a row, and the forwarder sees only Alt+G.

**Verify 3, Timeline.** The window capture listener now runs before the tab root's `onKeydown` and stops the keys it handles (Ctrl/Cmd+E, Ctrl/Cmd+Shift+E, Ctrl/Cmd+L anywhere in the visible tab, Ctrl/Cmd+F and / with focus inside the tab), so the root never sees them and each key is handled once. With focus outside the tab Ctrl+F still goes to DevTools, as before. A key `onKeydown` passes on (for example Ctrl+L while typing in the filter) is not stopped.

**Built.** Timeline, Profiler, Memory, inspector and property list listen in the capture phase and call `stopPropagation` next to each `preventDefault`. Unit tests with a `document` listener standing in for the forwarder in `tests/timeline-tab.spec.ts`, `tests/profiler-tab.spec.ts`, `tests/memory-tab.spec.ts`, `tests/inspector-view.spec.ts` and `tests/property-list.spec.ts`; each failed before the change. `tests/memory-tab.spec.ts` now stops every fixture after each test: its unstopped tabs stayed attached and took Ctrl+E and Ctrl+L from the Profiler and Timeline specs when the files ran together (4 failures at HEAD in a combined run).

**E2E (written, run by QA):** `timeline-navigation-devtools` "Ctrl+F focuses Filter events and Ctrl+E records, before the DevTools keyboard forwarder", `profiler-devtools` "Ctrl+E records and stops and Ctrl+F focuses Filter components, ...", `memory-devtools` "Ctrl+E records creations and stops, ...". Memory has no find field, so it has no Ctrl+F test.

No hook bytes; no visible change.
