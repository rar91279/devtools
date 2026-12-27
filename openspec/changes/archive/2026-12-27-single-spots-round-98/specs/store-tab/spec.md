## MODIFIED Requirements

### Requirement: Changes section rows
The Changes section SHALL list the paths that differ between the state of record `prev` and the selected state, one row each: `+` (added), `−` (removed) or `~` (changed) with `aria-label` "added", "removed" or "changed", the path in monospace (`items[2]`, `user.token`) and a short value preview (`old → new` for changes). At most 200 paths SHALL be listed, followed by "and N more".

#### Scenario: Increment on the fixture
- **WHEN** the fixture dispatched `increment` and the user selects its row
- **THEN** the row shows "1 change" and the Changes section lists `~ count: 0 → 1`

## ADDED Requirements

### Requirement: Path and value of a change
A row that names a path and its value SHALL read "<path>: <value>".

#### Scenario: Added item [unit]
- **WHEN** an action added "item" at `items[0]`
- **THEN** the row reads `items[0]: "item"`
