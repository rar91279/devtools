## Context

Contracts: architecture section 4; the hook method `enableUpdateHighlight` gains an optional second argument (`types.ts`: the debug host method signature only, no new type).

## Decisions

**D1 Notice layout.** `.recent-updates > .empty` becomes `display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2)`, so the text and the button share one centred line and wrap together in a narrow pane. No change to `.text-btn` (it is used everywhere).

**D2 Sources pane.** `sources-app.html` binds `update-highlight.bind="updateHighlight"` and `turn-on-updates.bind="() => turnOnUpdateHighlight()"` (the shell has both). The Sources pane is read-only for page values, not for settings; turning tracking on is a setting. Rejected: hiding the section in the Sources pane (the user saw it and expects it to work; the counts help at a pause).

**D3 Visible result.** No new toast: after Turn on the section body re-renders to the empty text "No updates yet…" or the rows, which is the visible confirmation. The e2e asserts it on all three surfaces.

**D4 Two settings, one hook switch.** `PREF_UPDATE_OUTLINE = 'au-devtools.updateOutline'`, `parseBoolean`, default `false` (user decision 2026-12-16). Settings > General: "Track updates" hint becomes "Counts updates in the tree and lists them under Updates. (Alt+U)"; below it, indented, checkbox "Outline updates on the page" with hint "Outlines a component on the page when it re-renders.", `disabled` while Track updates is off. The shell calls `enableUpdateHighlight(updateHighlight, updateOutline)` on either change; `syncSetting` lists the new key. Hook: `enable(on, outline)` stores `outline`; `draw()` emits counts as today and runs the box loop only when `outline`; turning outline off removes the host and boxes (`disable` code reused). Alt+U keeps toggling tracking only. Migration: none; the new key is absent and reads `false`, so tracking alone no longer outlines until the user turns the outline on (user decision). The guide and the Track updates screenshots say so.

## Risks

- Hook call from an older panel with one argument: `outline` defaults to `true`.

## Results

- **Turn on (item 2b):** the new real-DevTools e2e `e2e/tests/track-updates-split-devtools.spec.ts` presses Turn on in the panel, the Elements pane and the Sources pane (paused on `increment`) on v2 (4192) and v1 (4175). Against the build without the Sources binding it failed at the Sources pane step ("Track updates is off. Turn on" stayed); the panel and the Elements pane already worked. With the fix: 4/4 pass.
- **Alignment (item 2a):** the e2e checks the button centre against the text line centre (Range over the text node) in all three surfaces, at the default DevTools sizes rather than 600 px / 300 px. Headless Chromium measured within 2 px even with the old CSS, so the bug in the user's screenshot did not reproduce headless; the flex layout (D1, class `updates-off` so the "No updates yet" text is untouched) centres it by construction. Manual check needed.
- **Outline off (item 3):** e2e "Outline updates off keeps counting without drawing on the page" passes on both fixtures (tree count rises, no `au-devtools-updates`, `getUpdateFlashes()` empty). The devtools page also passes the outline flag when it re-applies the stored settings after a hook install or a storage change, so a reload keeps outline off.
- **HOOK_MEASURE (3 runs, 500 clicks, median ms; Track updates with outline / without):** Aurelia 2: 4.8 / 4.8, 5.9 / 5.1, 5.0 / 4.6. Aurelia 1: 3.9 / 3.8, 3.3 / 3.1, 3.1 / 3.0. The synchronous click loop does not include the frame where boxes are drawn, so the difference is within noise; outline off saves the per-frame rect read and box DOM, not click time.
- **Prehook:** untouched (3.74 kB built).
- **Manual checklist (all of the above was headless only):** in branded Chrome, pause in a component method, open Sources > Aurelia, expand Updates and press Turn on: the line should change to "No updates yet." or rows. Check that the Turn on button sits on the text line in the panel and the Elements pane. Turn Outline updates off and click a counter: the tree count rises and nothing is drawn on the page; reload the page and check it stays off.
