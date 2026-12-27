## MODIFIED Requirements

### Requirement: Single click selects, subscribers load on demand
A single click or Enter on a name SHALL select it and load only that name's subscribers into the detail; it SHALL NOT dispatch, open or navigate. Enter SHALL then move the focus to the detail, and Esc there back to the name. The detail header SHALL show the name and a summary such as "signal · 3 subscribers".

#### Scenario: Select a channel (unit)
- **WHEN** the user clicks `user:saved`
- **THEN** exactly one listener request is made for `user:saved`, the list "Subscribers of user:saved" shows its rows, and no dispatch or source call happens

#### Scenario: No listener rows before selection (unit)
- **WHEN** the tab renders a snapshot
- **THEN** no listener request is made

### Requirement: Select in Components
Select in Components SHALL switch to the Components tab, select the owner and focus its tree row; for a detached owner it SHALL announce "This component is no longer on the page." and stay.

#### Scenario: Keyboard path to the owner (panel e2e)
- **WHEN** the user focuses the selected tab, goes to Messaging with End (or ArrowLeft from Components), presses Ctrl+F, types `refresh`, presses Escape twice, ArrowDown to `refresh`, Enter, Escape, Alt+Enter and Alt+C
- **THEN** the Components tab is active and the owning component's row is focused
