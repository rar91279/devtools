## MODIFIED Requirements

### Requirement: Edits are shown as pending until confirmed
After an edit is committed, the row SHALL show the committed text as pending (dimmed) until a matching `property-changed` push or the `setPropertyById` result arrives, at most 500 ms, then show the confirmed value. On `{ error }` the row SHALL revert to the old value and show "Could not set value: <message>" with `role=alert`.

#### Scenario: Keyboard edit sends the call
- **WHEN** a property row is focused, the user presses Enter (or F2), types `42` and presses Enter
- **THEN** the debug host receives `setPropertyById` with the selected `componentId`, the property name and `42` embedded via `JSON.stringify`

#### Scenario: Edit error reverts
- **WHEN** the host returns `{ error: 'read-only' }` for an edit
- **THEN** the row shows the previous value and an element with `role=alert` contains "Could not set value: read-only"

### Requirement: Add and delete nested entries
More actions SHALL offer "Add item" on an array row, "Add property" on a plain object row and "Delete" on any nested row of an editable list. "Add item" SHALL open a field "New item value" and push; "Add property" SHALL open fields "New property name" and "New property value"; Enter SHALL add, Escape SHALL cancel and refocus the parent row. "Delete" SHALL splice an array item or delete a key, without confirmation. New values SHALL be read as a number, `true`, `false`, `null`, JSON, else text.

#### Scenario: Add item [unit]
- **WHEN** the user chooses "Add item" on `tags`, types `42` and presses Enter
- **THEN** the debug host receives `addPropertyEntry(componentId, ['tags'], null, 42)`

#### Scenario: Add property exists [unit]
- **WHEN** the hook answers `{ error: 'A property named role already exists' }`
- **THEN** the parent row shows "Could not set value: A property named role already exists" in a `role=alert` element

#### Scenario: Delete a user [e2e]
- **WHEN** the user chooses "Delete" on `app` > `users` > `1`
- **THEN** the page shows one `user-card` fewer and the Components tree loses that row

#### Scenario: Aurelia 1 [unit]
- **WHEN** `deletePropertyEntry(id, ['items', 0])` runs on a v1 view-model double
- **THEN** `items.splice(0, 1)` was called

### Requirement: Invalid typed input is reported
Text that is not a number on a number row SHALL keep the row in edit and show "Could not set value: Enter a number" in the row's alert line; text other than `true` or `false` on a boolean row SHALL show "Could not set value: Enter true or false". `NaN`, `Infinity` and `-Infinity` SHALL be accepted as numbers.

#### Scenario: Bad number [unit]
- **WHEN** a number row is edited to `abc`
- **THEN** the writer is not called and a `role="alert"` element reads "Could not set value: Enter a number"

#### Scenario: NaN [unit]
- **WHEN** a number row is edited to `NaN`
- **THEN** the writer receives `NaN`

### Requirement: Expand click after a refresh
When the user opens a closed value and a refresh replaces the row, or the page's debug value behind it, while the value loads, the property list SHALL open the row now at the same path, asking once more with that row's debug id when it differs. If the answer is empty and no row with another debug id is at that path, or the second ask answers nothing too, the live region SHALL say "Could not open <name>: it changed while loading. Click again."

#### Scenario: Row replaced while loading [unit]
- **WHEN** a new pick of the same component replaces the clicked row with a new row (new debug id) before the answer arrives
- **THEN** the new row opens with the value read through its debug id

#### Scenario: Debug id replaced [unit]
- **WHEN** a refresh swaps a closed row's debug id between the render and the click and the old id answers nothing
- **THEN** one click opens the row through the new id

#### Scenario: Row gone [unit]
- **WHEN** the old id answers nothing and no row is at that path any more
- **THEN** the live region says "Could not open user: it changed while loading. Click again."

#### Scenario: Under CPU throttling [e2e]
- **WHEN** on the v2 fixture under 4x CPU throttling the user opens a closed value with one click, twenty times
- **THEN** the value opens each time

### Requirement: Date editor input errors
Pasted text that is not an ISO time with a zone SHALL show "Could not set value: Enter a date with a time zone, for example 2026-12-07T10:00:00Z" and change nothing. An Invalid Date or a year outside 1 to 9999 SHALL open an empty field, and saving it empty SHALL write nothing; emptying the field of a valid date SHALL show "Could not set value: Enter a date and time" and write nothing.

#### Scenario: Pasted text without a zone [unit]
- **WHEN** the user pastes `2026-12-07 11:00` into the field
- **THEN** the row's alert reads "Could not set value: Enter a date with a time zone, for example 2026-12-07T10:00:00Z" and the field is unchanged

#### Scenario: Empty field [unit]
- **WHEN** an Invalid Date row is saved with an empty field, and a valid date row is saved after the field was emptied
- **THEN** nothing is written in both cases, and the second row's alert reads "Could not set value: Enter a date and time"
