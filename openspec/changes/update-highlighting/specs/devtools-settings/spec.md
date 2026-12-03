## ADDED Requirements

### Requirement: Update highlight setting in the dialog
The Settings dialog SHALL contain a "Flash components on update" checkbox directly below "Highlight on hover", unchecked by default, with `aria-keyshortcuts="Alt+U"` and described (`aria-describedby`) by a `.setting-hint` reading "Outlines a component when a binding in its template updates the DOM. (Alt+U)".

#### Scenario: Update checkbox with hint [e2e]
- **WHEN** the Settings dialog is open in `panel.html`
- **THEN** a checkbox named "Flash components on update" follows "Highlight on hover", is unchecked, has `aria-keyshortcuts="Alt+U"` and its description contains "binding in its template"

#### Scenario: Toggle announced [unit]
- **WHEN** the user checks "Flash components on update"
- **THEN** the live region says "Update highlighting on"

### Requirement: Update highlight preference
The update highlight setting SHALL be stored in `localStorage` under `au-devtools.updateHighlight`, exported as `PREF_UPDATE_HIGHLIGHT` from `src/sidebar/preferences.ts`, read with `parseBoolean` and defaulting to off, and SHALL be applied live in the other surface through the existing `storage` listener (`syncSetting`).

#### Scenario: Default off [unit]
- **WHEN** `au-devtools.updateHighlight` is absent or holds "maybe"
- **THEN** the setting reads off

#### Scenario: Synced between surfaces [unit]
- **WHEN** a `storage` event sets `au-devtools.updateHighlight` to "true" while the sidebar shell is attached
- **THEN** the sidebar shows the setting on without reload
