## MODIFIED Requirements

### Requirement: Watched change rows
While the `events` layer is recorded, each change of a property whose watch has Log changes or Break on change on SHALL add one row with layer `events`, title `<component>.<property>`, the component's id and name (none for a value of a service, which gives the title its name), a `detail` with `change: "watched"` and one-line previews of the old and new value, and the old and new value as a bounded payload.

#### Scenario: Logged change [unit]
- **WHEN** Log changes is on for `value` and it changes from 1 to 2 while Events are recorded
- **THEN** one row is added with title `<component>.value`, `from` `1` and `to` `2`

#### Scenario: Large value [unit]
- **WHEN** the new value is a 10 000-item array
- **THEN** the row's payload holds at most 50 items of it

#### Scenario: Value of a service [unit]
- **WHEN** Log changes is on for `user` of `SessionStore` and it changes while Events are recorded
- **THEN** the row has the title `SessionStore.user` and no component
