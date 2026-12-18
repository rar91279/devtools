## ADDED Requirements

### Requirement: Command palette
Ctrl+K (Cmd+K on macOS) in the Aurelia panel SHALL open a dialog "Run a command" with a text field and a list of entries: "Go to <tab>" for each tab the page can use, the panel actions (start or stop the picker, Hover highlight, Track updates, Settings, Keyboard shortcuts) labelled by their current state, and one entry per component row the Components tree has loaded. The key SHALL not be handled while Settings is open.

#### Scenario: Go to a tab [unit]
- **WHEN** the palette is open and the user types "mem" and presses Enter
- **THEN** the Memory tab is active and the palette is closed

### Requirement: Command palette filter and run
Typed words SHALL filter the entries in any order, case-insensitive; at most 50 rows SHALL show, followed by "<n> more, type to narrow" when more match. Enter or a click SHALL run the active entry through the same method as its button or shortcut and close the dialog; Escape SHALL close it. Closing SHALL return focus to where it was, unless the entry moves it (a Go to entry focuses its tab, a component entry its tree row).

#### Scenario: Words in any order [unit]
- **WHEN** the entries hold a component "user-card" and the user types "card user"
- **THEN** the list shows "user-card"

#### Scenario: Long list capped [unit]
- **WHEN** 120 components match the query
- **THEN** 50 rows show and the line reads "70 more, type to narrow"

#### Scenario: Select a component in Chrome [e2e]
- **WHEN** the Timeline tab is active in real DevTools on the Aurelia 2 and the Aurelia 1 fixture and the user presses Ctrl+K, types "counter" and presses Enter
- **THEN** the Components tab is active with `counter` selected in the tree and the inspector, and DevTools still shows the Aurelia panel

#### Scenario: Escape returns focus [unit]
- **WHEN** the Components search field has the focus, the user opens the palette and presses Escape
- **THEN** the palette is closed and the Components search field has the focus again

### Requirement: Command palette is accessible
The palette SHALL be a `role="dialog"` with `aria-modal="true"` and the label "Run a command"; its text field SHALL be a `role="combobox"` that controls a `role="listbox"` and names the active `role="option"` through `aria-activedescendant`; ArrowDown and ArrowUp SHALL move the active row and wrap at the ends.

#### Scenario: Arrow keys move the active row [unit]
- **WHEN** the palette shows three rows and the user presses ArrowUp on the first
- **THEN** the third row has `aria-selected="true"` and the field's `aria-activedescendant` is its id

### Requirement: Command palette shortcut listed
The keyboard shortcut list and the Antora shortcuts page SHALL list "Ctrl+K / Cmd+K", where "Panel", action "Run a command: go to a tab, run a panel action or select a component".

#### Scenario: Listed in Settings [unit]
- **WHEN** the shortcut list renders
- **THEN** it has the row "Ctrl+K / Cmd+K" for "Panel" after the Alt+[ / Alt+] row
