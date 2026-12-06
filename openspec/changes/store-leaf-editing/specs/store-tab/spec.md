## MODIFIED Requirements

### Requirement: State tree
The state pane SHALL show the state after the selected row as an expandable tree with copy-value, using the existing property list. Expanding a node SHALL NOT call the host. Expanded paths SHALL stay expanded when the selection changes. The pane SHALL show the action payload in a section collapsed by default, hidden for `@init`. Values SHALL be read-only except as "Edit a state value" allows.

#### Scenario: Expand a nested value
- **WHEN** a row whose state contains an array of objects is selected and the user expands the array
- **THEN** its items are shown and no host method is called

#### Scenario: Expansion survives selection
- **WHEN** `todos` is expanded and the user selects another row
- **THEN** `todos` is still expanded

#### Scenario: Read only
- **WHEN** a row that is not current is selected
- **THEN** no value has an edit control, a string, number, boolean or null value's title is the value followed by "Jump to this row to edit its state." on a second line, and an object or array value's title is only the value

#### Scenario: State not sent with the event
- **WHEN** a row whose record has `stateOmitted: true` is selected
- **THEN** the tab calls `getStoreState(name, index)` once and shows the result

#### Scenario: State no longer kept
- **WHEN** `getStoreState` returns `{ error: 'not-kept' }`
- **THEN** the state pane shows "This store does not keep the state of past actions." and Jump to state is disabled for that row

## ADDED Requirements

### Requirement: Edit a state value
On the current row of a store with time travel whose state is not too large, string, number, boolean and null values SHALL be editable with the inspector's edit control; objects and arrays SHALL not, and Add item, Add property and Delete SHALL not be offered. A commit SHALL call `storeEditState(store, path, value)`, then show the new "@edit <path>" row selected and current and announce "Page state changed: <path>". An error SHALL show "Couldn't set value: <error>" under the value.

#### Scenario: Edit count [unit]
- **WHEN** the user edits `count` to `5` on the current row
- **THEN** the host receives `storeEditState('default', ['count'], 5)`, a row "@edit count" is selected and current and "Page state changed: count" is announced

#### Scenario: Without time travel [unit]
- **WHEN** the store has no time travel
- **THEN** no value has an edit control

#### Scenario: Edit and undo in Chrome [e2e]
- **WHEN** the user edits `count` to 5 on the Aurelia 2 fixture, then jumps to the previous row
- **THEN** the page shows 5, then the old count
