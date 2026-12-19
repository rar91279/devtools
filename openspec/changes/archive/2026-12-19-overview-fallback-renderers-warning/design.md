## Context

Code read on HEAD `a9591a10`.

- `panel-app.ts:444-447` `refreshOptionalTabs`: when the active tab is an optional tab whose flag is `false`, `activeTab = 'components'` and the "<Tab> tab closed" announcement. `panel-app.ts:450-452` `showAvailableTab` (called from `onDetected`) also sets `'components'` when the active tab is not in `barTabs`; outside a file-only profile (cleared before the call) only optional tabs can be left out, so both lines are the same U2 case.
- Overview is always in `barTabs` when the page is detected and is already the first-run default (`PREF_PANEL_TAB` fallback `'overview'`, `panel-app.ts:90`).
- `validation-tab.ts:92` `renderers` returns the joined names or `'none'`; `snapshot.version` is `1` on Aurelia 1 (`emptyWay` uses it). The template shows `<dt>Renderers</dt><dd>${renderers}</dd>`.
- The Aurelia 1 fixture's `plugin-demo` controller adds no renderer, so it shows the warning; the Aurelia 2 fixture shows `validation-container`.
- `--warn` is the existing warning colour token (`messaging-tab.css:91`).

## Verify first

1. Confirm no other caller sets `'components'` as a fallback for a left-out tab (the cross-tab entry points `selectComponent` and `searchComponents` go to Components on purpose and stay).
2. Confirm on the fixtures that the Aurelia 1 `plugin-demo` controller reports `renderers: []` and the Aurelia 2 one `['validation-container']` (unit fixtures in `tests/hook-plugins-validation.spec.ts` already cover both shapes).

## Decisions

**D1 Fallback.** Both lines set `'overview'`. Announcement text unchanged. No new state.

**D2 Renderers warning.** A getter `renderersWarning` (`snapshot.version === 1 && !selected.renderers.length`); the `dd` gets class `validation-warn` (`color: var(--warn)` in `validation-tab.css`) and the text "none: errors are not shown on the page". The words carry the meaning, so colour is not the only cue; no icon, no notice block.

## Byte budget

0 hook bytes; panel code only.
