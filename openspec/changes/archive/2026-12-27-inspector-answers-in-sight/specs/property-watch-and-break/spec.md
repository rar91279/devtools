## ADDED Requirements

### Requirement: Check mark on a watch that is on
In the row menu "Log changes to console" and "Pause when it changes" SHALL show a check mark before the words while they are on, and none while they are off, without moving the words. The mark SHALL be visible in forced colours.

#### Scenario: Log is on [e2e]
- **WHEN** Log changes is on for `value` and the user opens its menu
- **THEN** a check mark stands before "Log changes to console" and none before "Pause when it changes"
