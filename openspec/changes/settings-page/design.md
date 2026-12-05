# Design

## Context

- `settings-popover` is a non-modal `role=dialog` under the gear in `DevtoolsShell`, with groups: general checkboxes (Follow Elements selection, Highlight on hover, Flash components on update, Show Aurelia in the Performance panel), Theme, Components tree, Timeline buffer size (panel only), Editor, About. Changes apply at once through `onSettingChange`; prefs live in `localStorage` keys synced by the `storage` event.
- `openSettings(fieldId)` opens it focused on a field ("Change buffer size", unset editor).

## Decisions

**D1 Page, not tab.** The shell gets `settingsOpen: boolean`. The content area below the header holds the tab panels with `show.bind="!settingsOpen"` (not `if`, so tab view-models, selection, scroll and expanded rows survive) and `<settings-page if.bind="settingsOpen">`. The tab bar stays rendered and hidden with the content (`hidden` while settings is open, so arrow keys cannot reach a tab that is not shown). Settings is never in `PANEL_TABS`.

**D2 Structure.** `<section role="region" aria-labelledby="settings-heading">`: a top row with a "Back" button (`aria-label` "Back to <tab name>") and `<h2 id="settings-heading" tabindex="-1">Settings</h2>`; then fieldsets "General", "Theme", "Components tree", "Timeline" (panel only: buffer size), "Editor", "Keyboard shortcuts", and the About line with the link "All shortcuts and docs" (user guide URL, `#keyboard-shortcuts`). Wide (container ≥ 640 px): two columns of fieldsets, max width 960 px; narrow: one column. Plain CSS with tokens.

**D3 Open and close.** The gear keeps `aria-expanded` (true while open) and `aria-controls` the region. Open: focus the heading, or the requested field for `openSettings(fieldId)`; announce "Settings". Close by Back, Escape (inside the page, not while a select is open) or the gear: focus returns to the gear; announce the tab name. Escape in the page does not reach the panel's other Escape handlers (stopped in the page).

**D4 Shortcuts table.** `src/shared/shortcuts.ts` exports `SHORTCUTS: { keys: string; action: string; where: 'Everywhere' | 'Components' | 'Inspector' | 'Timeline' | 'Profiler' | 'Store' | 'Messaging' | 'Elements pane' }[]`, the single list. The page renders it as a table per `where` (`<table>` with caption = where, columns "Keys", "Action"; keys in `<kbd>`). `tests/shortcuts.spec.ts` reads `docs/antora/modules/ROOT/pages/shortcuts.adoc` and checks every entry's keys and action appear there, so docs and UI cannot drift. Existing `aria-keyshortcuts` values are not generated from it (out of scope).

**D5 `?`.** In the shell's keydown: `event.key === '?'` without Ctrl/Alt/Meta (Shift allowed, de-DE types `?` with Shift+ß), not in a text field, not while Settings is open -> open Settings with focus on the "Keyboard shortcuts" heading. Listed in the table itself ("?" / "Show keyboard shortcuts" / Everywhere).

**D6 Compatibility.** Setting keys, `SettingKey` values, pref keys and defaults are unchanged; `openSettings(fieldId)` keeps working. `onSettingChange` and the storage sync are untouched.

## Data flow

UI only: gear / `?` / `openSettings(fieldId)` -> shell `settingsOpen` -> `<settings-page>` -> `onSettingChange` (unchanged) -> prefs and debug host as today.

## Contracts (architecture §4)

No `types.ts` change; no hook change. New `src/shared/shortcuts.ts`.

## Aurelia 1 vs 2

Identical.

## Performance

The page is created on open (`if`), tab views stay alive hidden; no page evals.

## Risks

- Hidden tabs keep polling (Router, Store poll while shown): each tab's existing "is visible" gate must treat `settingsOpen` as hidden; unit test the Store and Router poll stop while Settings is open.
- Keyboard traps: the page is not modal; Tab leaves it to the header, which is correct.

## Out of scope

`options_page`, rebinding shortcuts, Settings search, generating `aria-keyshortcuts` from the table.
