## ADDED Requirements

### Requirement: Watched change rows
While the `events` layer is recorded, each change of a property whose watch has Log changes or Break on change on SHALL add one row with layer `events`, title `<component>.<property>`, the component's id and name, a `detail` with `change: "watched"` and one-line previews of the old and new value, and the old and new value as a bounded payload. With Break on change the row SHALL be added before the pause. Without recording or with the `events` layer off, the watch SHALL add no row and do no more than a flag check.

#### Scenario: Logged change [unit]
- **WHEN** Log changes is on for `value` and it changes from 1 to 2 while Events are recorded
- **THEN** one row is added with title `<component>.value`, `from` `1` and `to` `2`

#### Scenario: Not recording [unit]
- **WHEN** the same change happens while the Timeline does not record
- **THEN** no row is added

#### Scenario: Large value [unit]
- **WHEN** the new value is a 10 000-item array
- **THEN** the row's payload holds at most 50 items of it
