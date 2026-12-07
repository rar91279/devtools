## ADDED Requirements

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
- **THEN** only that row is shown, the line says "1 match" and the size line starts with "State size:"

### Requirement: Find in state results
A polite line under the field SHALL say "<n> matches" ("1 match"), "Showing the first 200 matches." above 200, or "No key or value matches "<text>"."

#### Scenario: Counts [unit]
- **WHEN** the text matches one value, then nothing (`zzz`)
- **THEN** the line says "1 match", then "No key or value matches "zzz"."

#### Scenario: Cap [unit]
- **WHEN** the text matches 250 values
- **THEN** 200 are shown and the line says "Showing the first 200 matches."

### Requirement: State size
A line SHALL give the selected state's JSON size and its three largest top-level keys: "State size: <size>. Largest: <key> <size>, …." (only "State size: <size>." for an array or primitive state). Sizes are "<n> B" below 1 KB, whole "<n> KB" below 1 MB and "<n.n> MB" above. It SHALL be hidden while the state is not kept.

#### Scenario: Object state [unit]
- **WHEN** the state's JSON is 2048 characters, of which `entities` is 1500 and `ui` 300
- **THEN** the line starts with "State size: 2 KB. Largest: entities 1 KB, ui 300 B"

#### Scenario: Array state [unit]
- **WHEN** the state is an array whose JSON is 500 characters
- **THEN** the line is "State size: 500 B."
