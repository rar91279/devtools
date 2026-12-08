## ADDED Requirements

### Requirement: State rows built when opened
The State tree SHALL build rows only for the paths that are open: a closed object, array or array group row SHALL know only whether it can be opened and SHALL build its children when it is opened. Find in state SHALL build rows only for its matches and their ancestors. What the tree shows SHALL NOT change.

#### Scenario: Large state on selection [unit]
- **WHEN** a record whose state holds a 50 000-item array is selected
- **THEN** only the top-level rows and the array's first-level groups are built

#### Scenario: Open a closed row [unit]
- **WHEN** a closed group row is opened
- **THEN** its rows are built once and shown, and closing and opening it again builds nothing

#### Scenario: Open paths survive a new action [unit]
- **GIVEN** a nested row is open
- **WHEN** a new action is selected
- **THEN** the same path is open in the new state and no closed path below it is built

### Requirement: Size line computed once per action
The State size line SHALL be computed at most once per action record, with one serialisation of each top-level key, and SHALL show the same text as before.

#### Scenario: Reselect a record [unit]
- **WHEN** a record is selected, another one, and the first again
- **THEN** the first record's state is serialised for the size line only once
