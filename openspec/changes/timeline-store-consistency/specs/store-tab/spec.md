## MODIFIED Requirements

### Requirement: Action log rows
The log SHALL show one row per recorded action, newest first, so row 0 is at the bottom: index, action label and local time with milliseconds (`HH:MM:SS.mmm`, like Timeline, Messaging and Router). Row 0 SHALL be `@init`, or `@attached` when `timeTravel` is `false`. The label SHALL be `action.type` when it is a string, else `action.name`, else the action itself when it is a string, else the formatted value.

#### Scenario: Two actions in the fixture
- **WHEN** the snapshot has `@init` and two fixture actions
- **THEN** the listbox has three `option` rows, in order the second action, the first action and `@init`, each with a time

#### Scenario: Label rules
- **WHEN** actions are `{ type: 'add' }`, `{ name: 'toggle' }`, `'reset'` and `{ value: 1 }`
- **THEN** their labels are `add`, `toggle`, `reset` and the formatted value of `{ value: 1 }`

#### Scenario: Time text [unit]
- **WHEN** an action is recorded at 23:59:52.734
- **THEN** its row shows `23:59:52.734`, on Aurelia 1 and Aurelia 2
