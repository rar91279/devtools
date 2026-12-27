## MODIFIED Requirements

### Requirement: Row duration text
A Timeline row with a duration SHALL show it muted after its title as in the Profiler ("One notation" of `devtools-panel`), and its accessible name SHALL include it.

#### Scenario: Muted duration [unit]
- **WHEN** a click row has a duration of 12.43
- **THEN** the row shows "12 ms" after its title and its label ends with ", 12 ms"
