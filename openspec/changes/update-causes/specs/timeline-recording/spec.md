## ADDED Requirements

### Requirement: Row causes
While the Timeline records, a row of the events, event-bus or navigation layer pushed outside any other recorded event or publish handler SHALL start a cause `{ rowId, label }`. Every later row of the same task SHALL carry it in a `cause` field, never in `detail`, until the next task starts. A second such row SHALL start its own cause even when the first has not ended. The hook SHALL hold the cause as strings only, not as a reference to the row. Aurelia 1 and Aurelia 2.

#### Scenario: Later rows carry the cause [unit]
- **WHEN** a click row is pushed and its handler publishes `users:added`
- **THEN** the publish row's `cause` is `{ rowId: <click row id>, label: 'click button.save' }` and no row has a `causedBy` key in `detail`

#### Scenario: Second event is its own cause [unit]
- **WHEN** two click rows are pushed in the same task, outside any handler
- **THEN** the second click row has no `cause`, and a row pushed after it carries the second click's row id

#### Scenario: Cause ends with the task [unit]
- **WHEN** a click row is pushed and a row is pushed after the next task has started
- **THEN** that row has no `cause`

#### Scenario: Causes on both fixtures [e2e]
- **WHEN** the Timeline records and the user clicks a button that publishes, on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the publish row read from the hook carries the click row's id as its cause

### Requirement: Nested causes
A cause-layer row pushed inside another recorded handler SHALL carry the outer cause and become the cause of the rows after it, with the outer label as its only `parent`. No deeper chain SHALL be kept.

#### Scenario: One parent level [unit]
- **WHEN** a click handler publishes `a`, a subscriber of `a` publishes `b`, and a row follows inside `b`
- **THEN** the row's cause names the `a` publish with `parent` 'click …', and no cause names a second parent
