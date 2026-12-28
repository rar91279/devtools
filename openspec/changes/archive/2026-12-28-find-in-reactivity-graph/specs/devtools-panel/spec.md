## MODIFIED Requirements

### Requirement: One Find shortcut
Ctrl+F (Cmd+F on macOS) and `/` SHALL focus the active tab's Find or Filter field where it has one (Components, Timeline, Services, Router, Messaging, Profiler, Resources, Store, i18n, the inspector's property filter), or "Find in graph" while the graph is open, through one `isFindShortcut` check in `src/shared/shortcuts.ts`. `/` SHALL do nothing special in a text field, select or editable element, or while Ctrl, Cmd or Alt is held. The keyboard shortcut list SHALL read "Ctrl+F / Cmd+F or /".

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
