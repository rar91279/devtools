## MODIFIED Requirements

### Requirement: One filter field
Every tab list filter SHALL be a search row (`ui-theme` "One search row above every tree and list") with the `.*` regex toggle (see `ui-theme` "Filter regular expression toggle"), a 150 ms debounce, the match announcement of "Match counts in the search row", Ctrl/Cmd+F to focus it and select its text, and the keys of `ui-theme` "One keyboard for every search row".

#### Scenario: Esc twice [unit]
- **WHEN** the Resources filter holds "user" and the user presses Esc twice
- **THEN** the first Esc empties it and the second moves focus to the resource list's tab stop

### Requirement: One Find shortcut
Ctrl+F (Cmd+F on macOS) and `/` SHALL focus the active tab's Find or Filter field wherever a Find shortcut exists (Components, Timeline, Services, Router, Messaging, Profiler, Resources, Store, i18n, and the inspector's property filter), through one `isFindShortcut` check in `src/shared/shortcuts.ts`. `/` SHALL do nothing special while the focus is in a text field, select or editable element, or while Ctrl, Cmd or Alt is held. The keyboard shortcut list SHALL read "Ctrl+F / Cmd+F or /".

#### Scenario: Find keys [unit]
- **WHEN** `isFindShortcut` is asked for Ctrl+F, Cmd+F, `/` on a tree row, Shift+7 giving `/`, `/` inside an input, and Ctrl+`/`
- **THEN** it answers true, true, true, true, false, false

#### Scenario: Slash in Components [unit]
- **WHEN** a Components tree row is focused and the user presses `/`
- **THEN** the panel search is focused and the key's default is prevented

#### Scenario: Slash in the Timeline [unit]
- **WHEN** the Timeline list is focused and the user presses `/`
- **THEN** the Timeline filter is focused

#### Scenario: Slash on a tree row [e2e]
- **WHEN** on the v2 fixture a Components row is focused and the user presses `/`
- **THEN** the search field has the focus and holds no `/`

#### Scenario: Slash on the Timeline list [e2e]
- **WHEN** on the v2 fixture the Timeline list is focused and the user presses `/`
- **THEN** the Timeline filter has the focus

#### Scenario: Aurelia 1 slash [e2e]
- **WHEN** on the v1 fixture a Components row is focused and the user presses `/`
- **THEN** the search field has the focus

#### Scenario: Store and i18n [unit]
- **WHEN** the Store log or the i18n key list is focused and the user presses Ctrl+F
- **THEN** "Filter actions" or "Filter keys" has the focus and its text is selected
