## ADDED Requirements

### Requirement: Right-click opens the row menu
A right-click on a value row that has "More actions" SHALL open the same menu with the same entries. In an open editor field, inside a text selection, on a link and everywhere else the native menu SHALL stay. The context-menu key sends the same event after it opened our menu; that SHALL open no second menu, so the event is also prevented inside the open menu.

#### Scenario: Right-click [unit]
- **WHEN** the user right-clicks the `value` row
- **THEN** the menu of "More actions for value" is open with the same entries, and the native menu is prevented

#### Scenario: Right-click in a field [unit]
- **WHEN** the user right-clicks the open editor field of the row, or selected text
- **THEN** our menu does not open and the event is not prevented

#### Scenario: Context-menu key [unit]
- **WHEN** the user presses the context-menu key on the focused `value` row and its event then reaches the open menu
- **THEN** one menu is open, "Edit value" keeps the focus, and the native menu is prevented

#### Scenario: Word selected by the click [unit]
- **WHEN** the right-click itself selects the word under it, as on macOS
- **THEN** our menu opens

## MODIFIED Requirements

### Requirement: Row actions menu
`<property-list>` rows SHALL show at most two buttons: Copy and "More actions" (`⋯`, `aria-label` "More actions for <key>", `aria-haspopup="menu"`), visible on hover and always on the focused row, at the right end. The menu SHALL list, when they apply to the row, "Edit value", "Log to console", "Log changes to console" and "Pause when it changes"; the last two are `menuitemcheckbox` items that set the existing Watch and Break state. Items that cannot apply SHALL not be rendered.

#### Scenario: Eligible row menu
- **WHEN** the user opens "More actions for value" on Main Counter's Bindables
- **THEN** the menu lists "Edit value", "Log to console", "Log changes to console" and "Pause when it changes", and no eye or tag icon exists in the row

#### Scenario: Pause from the menu
- **WHEN** the user activates "Pause when it changes" for `value`
- **THEN** the host receives the Break request for `value` and the item is checked

#### Scenario: Sidebar renders the same menu
- **WHEN** the Elements sidebar inspects `counter`
- **THEN** the `value` row has the same two buttons and menu
