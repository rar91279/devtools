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

(filled by the developer)
