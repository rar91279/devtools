## MODIFIED Requirements

### Requirement: Filter shows matching actions
A "Filter actions" field with the `.*` toggle (remembered as `au-devtools.filter-regex.store`) SHALL show only the rows whose label matches. It SHALL change what is shown, not what is recorded. Row 0 (`@init`) SHALL stay only while the filter is empty or matches it, an invalid pattern SHALL hide nothing, and keyboard navigation SHALL move over the shown rows only. There SHALL be no "Hide matching" toggle.

#### Scenario: Show only increments [unit]
- **WHEN** the log has `increment`, `addItem` and `increment` and the filter is `incr`
- **THEN** the log shows both `increment` rows, the count reads "2 matches", and no "Hide matching" button exists

### Requirement: Find in state
Above the State tree a field "Filter state" (title "Find keys and values in this state") SHALL find keys and string, number, boolean and null values that contain its text, case-insensitive. While it has text the tree SHALL show only matching rows and their ancestors, expanded, with the match marked. Escape SHALL clear it and restore the previous expansion.

#### Scenario: Value match [unit]
- **WHEN** the state is `{ users: [{ name: 'Ada' }, { name: 'Bob' }] }` and the user types `ada`
- **THEN** only `users`, `0` and `name` are shown and `Ada` is marked

#### Scenario: Key match [unit]
- **WHEN** the state is `{ count: 3, todos: [] }` and the user types `count`
- **THEN** only `count` is shown

#### Scenario: Escape restores [unit]
- **WHEN** `todos` was collapsed, the user types `ada` and presses Escape
- **THEN** the field is empty, all rows are back and `todos` is collapsed

#### Scenario: In Chrome [e2e]
- **WHEN** the user types `count` in Filter state on the v2 fixture's store, or `filter` on the v1 fixture's store
- **THEN** only that row is shown, the count reads "1 match" and the status bar reads "0 actions"
