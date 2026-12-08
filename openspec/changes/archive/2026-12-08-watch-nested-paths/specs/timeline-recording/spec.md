## ADDED Requirements

### Requirement: Watched change rows carry the path
A watched-change row of a nested or getter watch SHALL have the title `<component>.<path>` (for example `toggled-panel.selectedUser.name`), with the rest of the row as for a top-level watch.

#### Scenario: Nested watched change [e2e]
- **WHEN** the `events` layer is recorded and a watched `selectedUser.name` of `toggled-panel` changes
- **THEN** one row titled `toggled-panel.selectedUser.name` with `change: "watched"` is added
