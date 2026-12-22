## Context

HEAD `776f2ae2`. Checked at HEAD:
- `src/panel/tabs/components-tab.html:2`: `<split-pane ... keydown.trigger="onKeydown($event)">`; `components-tab.ts:1272-1277` `onKeydown`: on `isFindShortcut` calls `preventDefault()` and focuses `searchInput`.
- `src/panel/tabs/services-tab.html:2`: `<div class="services-tab" keydown.trigger="onKeydown($event)">`; `services-tab.ts:871-878`: focuses `filterInput`, `preventDefault()`, returns false.
- `src/panel/tabs/resources-tab.html:2`: same on `.resources-tab`; `resources-tab.ts:378-383`.
- None calls `stopPropagation()`. The forwarder (archived `window-shortcuts-capture` design, Results, Verify 1) is one `keydown` listener on `document`, bubble phase, that ignores `defaultPrevented`.
- Reference pattern: the Router tab and Timeline (round 87 and 88) stop only the keys they act on; unit pattern in `tests/timeline-tab.spec.ts` and `tests/router-tab.spec.ts` (a `document` listener stands in for the forwarder).
- Real-DevTools helper: `realKey(panel, 'KeyF', 'f', 2, { target, effect })` in `e2e/tests/router-devtools.spec.ts:174` and `timeline-navigation-devtools.spec.ts:73`.

## Verify first

1. Write the failing unit test first in each of the three specs: a `document` keydown listener records events; Ctrl+F with focus inside the tab focuses the find field and the listener sees nothing; Ctrl+G reaches the listener.
2. Check that no inner element of these tabs already stops Ctrl+F for its own reason (the inspector in the Components tab handles its own keys on `window` capture; Find there must still focus Find component).
3. Check that the Components tree's own keydown handlers and `onSearchKeydown` do not depend on Ctrl+F bubbling to the tab root.

## Decisions

**D1 Stop on the tab root.** In each `onKeydown`, call `event.stopPropagation()` with the existing `preventDefault()` for the Find shortcut only. The element listener runs before `document` in the bubble phase, so this is enough and keeps the listener where it is (no window listener, no capture). Same behaviour as the Router and Timeline: Ctrl+F with focus outside the tab still goes to DevTools.

**D2 Unit tests first** (Verify 1), one per tab.

**D3 E2E.** One real-DevTools test per tab: Ctrl+F with focus inside the tab focuses its find field (Find component, Filter services, Filter resources: use the field's accessible name at HEAD) and the DevTools Find bar stays closed. Hosts: `inspector-devtools.spec.ts` (Components), `services-used-by-devtools.spec.ts` (Services), `resources-devtools.spec.ts` (Resources), following `router-devtools.spec.ts:174`. Written by the developer, run by QA headless, `HEADED=1` and `SLOW=4`.

## Copy

None.

## Risks

- A DevTools shortcut users expect while focus is in these tabs: only Ctrl/Cmd+F is stopped, and only inside the tab.

## Results

Verify first, at `bfe44727`:
1. The three new unit tests (`Find stays in the tab` in `tests/components-tab.spec.ts`, `services-tab.spec.ts`, `resources-tab.spec.ts`) failed before the fix: the `document` listener saw `['f', 'g']`. After D1 it sees `['g']` and the find field has focus.
2. Inside the Components inspector, `inspector-view.ts` `onInspectorKeydown` already stops Ctrl+F and focuses Filter properties (unchanged). Nothing else in the three tabs stops Ctrl+F; tree rows bubble it to the tab root, so Find component still gets focus from the tree.
3. `onSearchKeydown` and the tree's own keydown handlers act on Enter, arrows, Escape and letters only; none depends on Ctrl+F reaching the tab root after them.

Built (D1): `event.stopPropagation()` next to the existing `preventDefault()` in `components-tab.ts`, `services-tab.ts` and `resources-tab.ts` `onKeydown`, for the Find shortcut only. 0 bytes in hook.js (panel code only).

E2E written, not run (QA runs them): `inspector-devtools.spec.ts` "Ctrl+F on a Components tree row focuses Find component ..." (Aurelia 2), `services-used-by-devtools.spec.ts` "Ctrl+F in Services focuses Filter services ..." (both fixtures, inside the existing Aurelia 2 / Aurelia 1 loop), `resources-devtools.spec.ts` "<Aurelia 2|Aurelia 1>: Ctrl+F on a Resources row focuses Filter resources ...". Each presses a real Ctrl+F through CDP on the tab's focused tree row and checks with `stable()` that the panel keeps focus on the field (DevTools opening its Find bar would take focus).

Docs: `docs/user-guide.md` and `shortcuts.adoc` now say the tabs (not only Messaging) keep Ctrl+F from DevTools. Copy otherwise unchanged; nothing visible changes.
