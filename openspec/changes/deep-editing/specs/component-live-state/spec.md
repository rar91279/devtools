## ADDED Requirements

### Requirement: Nested values are edited by path
A nested row of Bindables, Properties or Custom attributes SHALL be edited through `setPropertyPath(componentId, path, value)`, `path` starting with the top-level name. The hook SHALL change an array item with `splice` and an object key by assignment, SHALL refuse Maps, Sets, getter-only properties and frozen parents with "This value cannot be changed here", and SHALL answer "The value at <path> is no longer there" for a missing step. Pending and error states SHALL be as for top-level edits.

#### Scenario: Object key updates the page [e2e]
- **WHEN** the user expands `app` > `users` > `0` and edits `name` to `Ann`
- **THEN** the first `user-card` on the page shows `Ann` within 500 ms

#### Scenario: Array item through splice [unit]
- **WHEN** `setPropertyPath(id, ['tags', 1], 'b')` runs on a view-model whose `tags` array has a `splice` spy
- **THEN** `splice` was called with `(1, 1, 'b')` and the result is `{ ok: true }`

#### Scenario: Missing step [unit]
- **WHEN** `setPropertyPath(id, ['users', 5, 'name'], 'x')` runs and `users` has 2 items
- **THEN** it returns `{ error: 'The value at users[5].name is no longer there' }`

#### Scenario: Map refused [unit]
- **WHEN** the parent is a Map
- **THEN** it returns `{ error: 'This value cannot be changed here' }`

### Requirement: Add and delete nested entries
More actions SHALL offer "Add item" on an array row, "Add property" on a plain object row and "Delete" on any nested row of an editable list. "Add item" SHALL open a field "New item value" and push; "Add property" SHALL open fields "New property name" and "New property value"; Enter SHALL add, Escape SHALL cancel and refocus the parent row. "Delete" SHALL splice an array item or delete a key, without confirmation. New values SHALL be read as a number, `true`, `false`, `null`, JSON, else text.

#### Scenario: Add item [unit]
- **WHEN** the user chooses "Add item" on `tags`, types `42` and presses Enter
- **THEN** the debug host receives `addPropertyEntry(componentId, ['tags'], null, 42)`

#### Scenario: Add property exists [unit]
- **WHEN** the hook answers `{ error: 'A property named role already exists' }`
- **THEN** the parent row shows "Couldn't set value: A property named role already exists" in a `role=alert` element

#### Scenario: Delete a user [e2e]
- **WHEN** the user chooses "Delete" on `app` > `users` > `1`
- **THEN** the page shows one `user-card` fewer and the Components tree loses that row

#### Scenario: Aurelia 1 [unit]
- **WHEN** `deletePropertyEntry(id, ['items', 0])` runs on a v1 view-model double
- **THEN** `items.splice(0, 1)` was called
