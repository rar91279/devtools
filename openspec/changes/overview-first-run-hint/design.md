## Context

Code read on HEAD `a9591a10`.

- Preferences: `readPref`/`writePref` over `localStorage` (`src/sidebar/preferences.ts:72-88`), keys `au-devtools.*`; no permission involved.
- Picker: `DevtoolsShell.togglePicker()` (`devtools-shell.ts:314`), called by the header button (`panel-app.html:47`), Alt+P (`devtools-shell.ts:190`) and the palette action (`panel-app.ts:158`).
- Palette: opened only in `PanelApp.onKeydown` (`panel-app.ts:134-137`, `isPaletteKey`).
- Shortcut texts: `SHORTCUTS` in `src/shared/shortcuts.ts`: "Alt+P" (Start or stop the picker) and "Ctrl+K / Cmd+K" (Run a command). `profiler-waterfall.ts:52` already picks Cmd on macOS with `/Mac|iPhone|iPad/.test(navigator.platform)`.
- Overview gets the shell through `activate(shell: OverviewShell)` and reads `shell.activeTab`, `selectedFrame`, `frames`.

## Verify first

1. Confirm every picker start in the panel goes through `togglePicker` (button, Alt+P, palette), so one override covers all three.
2. Confirm the Overview template has a place above the app sections that does not shift the "No Aurelia app has started yet." empty text (the hint shows only with at least one card).

## Decisions

**D1 State.** `PREF_FIRST_RUN_HINT = 'au-devtools.panel.first-run-hint'`. `PanelApp.firstRunHint = readPref(PREF_FIRST_RUN_HINT, parseBoolean, true)`; `hideFirstRunHint()` sets it `false` and writes `'false'` (only when it was `true`). Called from a `togglePicker` override (before `super`), the palette-open branch of `onKeydown`, and Dismiss. The Elements pane's picker does not count (its hint never shows there; one surface, one place).

**D2 Text.** Built from `SHORTCUTS` keys: the picker key as is ("Alt+P"); the palette key's first half ("Ctrl+K"), the second ("Cmd+K") on macOS with the same platform test as the Profiler. So the line follows the shortcut list if it changes.

**D3 Markup.** In `overview-tab.html`, before the first section, while `shell.firstRunHint && cards.length`: `<p class="overview-hint" role="note">` with the text and a `text-btn` "Dismiss" (`data-icon="close"`, `aria-label="Dismiss the hint"`). Muted text, one line, ellipsized with the full text in the title when narrow; spacing with the `--space-*` tokens. Not an `aria-live` region (it is there from the start).

**D4 No setting.** No Settings row and no way back; clearing the extension's storage shows it again.

## Byte budget

0 hook bytes; panel code only.

## Risks

- e2e specs that assert the Overview's first element or count Overview buttons see one more line on a fresh profile: the builder greps `overview` in `e2e/tests` and sets the preference in those specs where it matters.
