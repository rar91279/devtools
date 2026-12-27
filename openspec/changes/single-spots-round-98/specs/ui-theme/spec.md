## ADDED Requirements

### Requirement: Values in forced colours
In forced colours a value that is only shown SHALL have no frame; an open editor field SHALL have one.

#### Scenario: High contrast [e2e]
- **WHEN** forced colours are on and `counter` is selected
- **THEN** its values have no visible border, and the field being edited has
