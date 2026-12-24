## MODIFIED Requirements

### Requirement: Command palette filter and run
Typed words SHALL filter the entries in any order, case-insensitive; at most 50 rows SHALL show, followed by "<n> more, type to narrow" when more match. Enter or a click SHALL run the active entry through the same method as its button or shortcut and close the dialog; Escape SHALL close it. Each opening SHALL start with an empty field. Closing SHALL return focus to where it was, unless the entry moves it (a Go to entry focuses its tab, a component entry its tree row).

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

#### Scenario: Second opening [unit]
- **WHEN** the user opens the palette, types "mem", presses Escape and opens it again
- **THEN** the field is empty, and Escape, Enter and a press outside each close it
