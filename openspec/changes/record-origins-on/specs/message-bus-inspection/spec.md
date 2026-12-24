## REMOVED Requirements

### Requirement: Origins are off by default
**Reason**: User decision, 2026-12-24: on by default, after the cost was measured.
**Migration**: None. A stored choice stays.

## ADDED Requirements

### Requirement: Origins on by default
Record origins SHALL be on until the user turns it off. While it is off no stack SHALL be taken for a publish or a dispatch, and while a log is paused none SHALL be taken for that log. The measured cost of leaving it on SHALL stand in `docs/team/record-origins-cost.md`.

#### Scenario: Off [unit]
- **WHEN** a message is published and an action dispatched while origin capture is off
- **THEN** no `Error` is created for either
