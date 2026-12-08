## ADDED Requirements

### Requirement: One copy of each kept state
The hook SHALL keep each recorded state once, as its JSON text, and SHALL parse it only when a record's state is read. The state size budget SHALL count exactly what is kept.

#### Scenario: One string per record [unit]
- **WHEN** 10 actions are recorded
- **THEN** each record holds its JSON text and no parsed copy, and reading a record's state returns the parsed state
