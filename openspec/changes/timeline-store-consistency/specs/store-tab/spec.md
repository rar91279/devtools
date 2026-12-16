## ADDED Requirements

### Requirement: Store times in milliseconds
The Store action log SHALL show each action's time as `HH:MM:SS.mmm`, like Timeline, Messaging and Router. Aurelia 1 and Aurelia 2.

#### Scenario: Time text [unit]
- **WHEN** an action is recorded at 23:59:52.734
- **THEN** its row shows `23:59:52.734`
