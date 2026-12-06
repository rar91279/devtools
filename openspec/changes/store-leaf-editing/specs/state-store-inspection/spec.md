## ADDED Requirements

### Requirement: Edit the current state
`storeEditState(name, path, value)` SHALL copy the store's current state, set the primitive value at `path`, set the result as the store state through the same handler as a jump (`DISPATCH` with `JUMP_TO_STATE`) and add a record with action `{ type: '@edit', path, value }` that becomes current, also while recording is paused. It SHALL return `{ ok: true }` and never throw.

#### Scenario: Edit a leaf [unit]
- **WHEN** `storeEditState('default', ['user', 'name'], 'Ann')` is called
- **THEN** `JUMP_TO_STATE` was sent once with `user.name` set to `"Ann"`, the log ends with `@edit user.name` with 1 change and `currentIndex` points at it

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the user edits `filter` to `"open"` in the Aurelia 1 fixture's store
- **THEN** the page shows "filter open"

### Requirement: Edit errors
`storeEditState` SHALL change nothing and return `{ error: 'The value at <path> is no longer there' }` for a missing step, `{ error: 'This value cannot be changed here' }` for an object or array target, and `{ error: 'time-travel-unavailable' }` for a store without time travel.

#### Scenario: Object target [unit]
- **WHEN** `storeEditState('default', ['user'], 1)` is called
- **THEN** it returns `{ error: 'This value cannot be changed here' }` and no message was sent
