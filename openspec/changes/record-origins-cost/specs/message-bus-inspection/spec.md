## ADDED Requirements

### Requirement: Origins are off by default
Record origins SHALL be off until the user turns it on. While it is off no stack SHALL be taken for a publish or a dispatch. The measured cost of leaving it on SHALL stand in `docs/team/record-origins-cost.md`.

#### Scenario: Off [unit]
- **WHEN** a message is published and an action dispatched with the default setting
- **THEN** no `Error` is created for either
