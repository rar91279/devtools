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

### Requirement: Find in state results
The search row SHALL show the count: "<n> matches" ("1 match"), "200+ matches" above 200, or "No matches", announced like every search count. A line under the field SHALL say "Showing the first 200 matches." above 200, or `No keys or values match "<text>".` with a "Clear filter" button.

#### Scenario: Counts [unit]
- **WHEN** the text matches one value, then nothing (`zzz`)
- **THEN** the count reads "1 match", then "No matches" with the line "No keys or values match "zzz"."

#### Scenario: Cap [unit]
- **WHEN** the text matches 250 values
- **THEN** 200 are shown, the count reads "200+ matches" and the line says "Showing the first 200 matches."
