## MODIFIED Requirements

### Requirement: Repeated problems are one row
Problems with the same kind, message, component and source line SHALL be one row with "(<n> times)" and the newest time, as in the Timeline. When the page has dropped old errors, it SHALL read "(<n>+ times)".

#### Scenario: Three times [unit]
- **WHEN** the same error is thrown three times
- **THEN** one row shows "(3 times)" and the time of the last

#### Scenario: Log full [unit]
- **WHEN** the log holds 200 errors and older ones were dropped
- **THEN** the number of a merged row reads "(3+ times)"
