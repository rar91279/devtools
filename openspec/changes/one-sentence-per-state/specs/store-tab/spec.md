## MODIFIED Requirements

### Requirement: Edit a state value
On the current row of a store with time travel whose state is not too large, string, number, boolean and null values SHALL be editable with the inspector's edit control; objects and arrays SHALL not, and Add item, Add property and Delete SHALL not be offered. A commit SHALL call `storeEditState(store, path, value)`, then show the new "@edit <path>" row selected and current and announce "Page state changed: <path>". An error SHALL show "Could not set value: <error>" under the value.

#### Scenario: Edit count [unit]
- **WHEN** the user edits `count` to `5` on the current row
- **THEN** the host receives `storeEditState('default', ['count'], 5)`, a row "@edit count" is selected and current and "Page state changed: count" is announced

#### Scenario: Without time travel [unit]
- **WHEN** the store has no time travel
- **THEN** no value has an edit control

#### Scenario: Edit and undo in Chrome [e2e]
- **WHEN** the user edits `count` to 5 on the Aurelia 2 fixture, then jumps to the previous row
- **THEN** the page shows 5, then the old count
