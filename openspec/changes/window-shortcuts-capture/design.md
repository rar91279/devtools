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
