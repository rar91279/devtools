## ADDED Requirements

### Requirement: Not validated yet
While a controller has no validation result, its Errors section and the Validation section of the inspector SHALL read "Not validated yet." and SHALL show no count. "No errors." SHALL show only when there are results and all are valid.

#### Scenario: Fresh form [unit]
- **WHEN** the controller has rules and an empty list of results
- **THEN** the section reads "Not validated yet." and no 0 is shown

#### Scenario: Valid form [unit]
- **WHEN** every result is valid
- **THEN** the section reads "No errors."
