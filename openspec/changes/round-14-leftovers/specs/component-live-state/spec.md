## ADDED Requirements

### Requirement: Parent preview follows Add and Delete
After a successful Add item, Add property or Delete, the inspector SHALL read the parent row's own value again together with its children, so its one-line preview matches the page. A failed change SHALL leave the parent row unchanged and show the existing error.

#### Scenario: Delete an item [unit]
- **WHEN** the user deletes `users[1]` of a 3-item `users` array and the hook answers `{ ok: true }`
- **THEN** the `users` row's value text equals the preview of the 2-item array

#### Scenario: Failed delete [unit]
- **WHEN** the hook answers `{ error: 'This value cannot be changed here' }`
- **THEN** the `users` row's value text is unchanged and the error is shown
