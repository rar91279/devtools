## ADDED Requirements

### Requirement: Action names contain the visible words
Every Messaging action button's accessible name SHALL start with its visible text: Log reads "Log to console: <name>" with a row selected, else "Log to console".

#### Scenario: Log name [unit]
- **WHEN** the subscriber row `counter` is selected
- **THEN** the Log button's accessible name is "Log to console: counter" and its visible text is "Log to console"
