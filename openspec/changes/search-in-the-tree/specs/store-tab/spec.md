## MODIFIED Requirements
### Requirement: Find in state
Above the State tree a field "Find in state" (title "Find keys and values in this state") SHALL find keys and string, number, boolean and null values that contain its text, case-insensitive. While it has text the tree SHALL show only matching rows and their ancestors, expanded, with the match marked. Escape SHALL clear it and restore the previous expansion.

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
- **WHEN** the user types `count` in Find in state on the v2 fixture's store, or `filter` on the v1 fixture's store
- **THEN** only that row is shown, the count reads "1 match" and the status bar reads "0 actions"

### Requirement: Find keeps a key match's children
In Find in state, a row that matches by key SHALL keep all its children in order: children holding a match expanded down to it, the other children shown collapsed and not marked. Counts and the 200 cap SHALL be unchanged.

#### Scenario: Key and descendant match [unit]
- **WHEN** the state is `{ user: { name: 'user1', tags: ['a'] } }` and the user types `user`
- **THEN** `user` is expanded with `name` (marked) and `tags` (collapsed, not marked), and the count reads "2 matches"

#### Scenario: Value-only parent [unit]
- **WHEN** the state is `{ list: { name: 'ada', age: 3 } }` and the user types `ada`
- **THEN** `list` shows only `name`

### Requirement: Find in state results
The search row SHALL show the count: "<n> matches" ("1 match"), "200+ matches" above 200, or "No matches", announced like every search count. A line under the field SHALL say "Showing the first 200 matches." above 200, or "No key or value matches "<text>"."

#### Scenario: Counts [unit]
- **WHEN** the text matches one value, then nothing (`zzz`)
- **THEN** the count reads "1 match", then "No matches" with the line "No key or value matches "zzz"."

#### Scenario: Cap [unit]
- **WHEN** the text matches 250 values
- **THEN** 200 are shown, the count reads "200+ matches" and the line says "Showing the first 200 matches."
