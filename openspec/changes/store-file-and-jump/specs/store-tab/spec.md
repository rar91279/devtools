## ADDED Requirements

### Requirement: Import opens a file
The import editor SHALL have a button "Open file…" that puts the text of a chosen file into the field and sends nothing; a file over 20 MB SHALL only show "This file is larger than 20 MB.". While the text holds the value "[hidden]", Apply and Ctrl/Cmd+Enter SHALL be off and the editor SHALL read "Some values were hidden when this was saved. Replace [hidden] first."

#### Scenario: Saved file [unit]
- **WHEN** the user opens a file with `{ "count": 5 }`
- **THEN** the field holds that text and the host received nothing

#### Scenario: Hidden value [unit]
- **WHEN** the text holds `"token": "[hidden]"`
- **THEN** Apply is off and the sentence is shown; after replacing it Apply is on

#### Scenario: Export and open [e2e]
- **WHEN** the user exports a state, opens the file and presses Apply, on both fixtures
- **THEN** the page shows that state

## MODIFIED Requirements

### Requirement: Jump to state
"Jump to state" SHALL call `storeJumpTo(store, index)` for the selected row. It SHALL be a button in the state pane header while the selected row is not current, with the title "Jump to state (Alt+Enter in the list)", and Alt+Enter on that row. A click, Enter and a double-click SHALL NOT change the page. On success the current marker SHALL move and the live region SHALL announce "Page state set to #N <label>".

#### Scenario: Jump from the button
- **WHEN** row 1 is selected while row 2 is current and the user activates "Jump to state"
- **THEN** the host receives `storeJumpTo('default', 1)`, row 1 becomes current and the live region announces "Page state set to #1 <label>"

#### Scenario: Jump with the keyboard
- **WHEN** row 1 has focus and the user presses Enter, or double-clicks it
- **THEN** row 1 is selected, the host receives no `storeJumpTo` and the page keeps its state

#### Scenario: Button hidden on the current row
- **WHEN** the selected row is current
- **THEN** no "Jump to state" button is shown

#### Scenario: End to end on the fixture
- **WHEN** the production fixture dispatched two actions and the tab jumps to row 1
- **THEN** the fixture DOM shows the state after the first action

#### Scenario: Alt+Enter [unit]
- **WHEN** row 1 has focus while row 2 is current and the user presses Alt+Enter
- **THEN** the host receives `storeJumpTo('default', 1)` once

#### Scenario: Alt+Enter without effect [unit]
- **WHEN** the row is current, or the store has no time travel, and the user presses Alt+Enter
- **THEN** the host receives no `storeJumpTo`

### Requirement: Keyboard
The action log SHALL be a single tab stop with roving tabindex. Down SHALL move to the next older row, Up to the next newer one, Home to the newest and End to row 0, PageUp/PageDown SHALL move by one visible page, and Enter SHALL move the focus to the state of the selected row. No key of the log but Alt+Enter ("Jump to state") SHALL change the page. The shortcut list SHALL have a line for it. Shortcuts of the log SHALL apply only inside the Store tab; Ctrl+L follows "One Clear shortcut".

#### Scenario: Arrow navigation
- **WHEN** the newest row (index 2) is focused and the user presses Down then End
- **THEN** row 1 and then row 0 become selected, and exactly one `option` has `tabindex="0"`

#### Scenario: Shortcut scope
- **WHEN** another tab is shown and the user presses Ctrl+L
- **THEN** the action log is not cleared

### Requirement: Pin a state path
Each state row's More actions menu SHALL offer **Pin in log**, labelled "Pin in log: <path>" with the title "Shows this value after each action, as a column in the log"; pinning SHALL replace the store's previous pin, and the log toolbar SHALL show "Pinned" and the path with an **Unpin** button labelled "Unpin <path>".

#### Scenario: Row action and chip [unit]
- **WHEN** the user presses Pin in log on the state row `filter`
- **THEN** the toolbar shows the chip "filter" with an Unpin button labelled "Unpin filter"
