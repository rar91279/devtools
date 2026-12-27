## MODIFIED Requirements

### Requirement: Origins on by default
Record where they come from SHALL be on until the user turns it off. While it is off no stack SHALL be taken for a publish or a dispatch, and while a log is paused none SHALL be taken for that log. The measured cost of leaving it on SHALL stand in `docs/team/record-origins-cost.md`.

#### Scenario: Off [unit]
- **WHEN** a message is published and an action dispatched while origin capture is off
- **THEN** no `Error` is created for either
