## ADDED Requirements

### Requirement: A late read never rolls back a push
A value read of a component (the selection read and the property snapshot read) whose answer arrives after a property push of the same component that came in after the read was sent SHALL NOT overwrite the pushed value: the selection read SHALL be sent once more and the snapshot read SHALL be dropped. Pushes of other components SHALL NOT affect the read. This holds for the panel, the Elements pane and the Sources pane, on Aurelia 1 and 2.

#### Scenario: Selection read overtaken [unit]
- **WHEN** `selectComponentByKey('aui-1')` is sent, a `property-changed` push sets `counter` of `aui-1` to 1, and then the read answers with `counter` 0
- **THEN** the read is sent once more and the shown `counter` is the second answer's, not 0

#### Scenario: Snapshot read overtaken [unit]
- **WHEN** a property snapshot read of `aui-1` is overtaken by a push of `aui-1`
- **THEN** the snapshot answer is dropped and the pushed value stays

#### Scenario: Other component [unit]
- **WHEN** a push of `aui-2` arrives while a read of `aui-1` is in flight
- **THEN** the read of `aui-1` is applied once, without a second read

#### Scenario: Values after resume [e2e]
- **WHEN** the page pauses in the root component's `increment` with the Sources pane open and resumes, on both fixtures
- **THEN** the pane shows counter 1
