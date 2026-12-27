## ADDED Requirements

### Requirement: Values in forced colours
In forced colours a value that is only shown SHALL have no visible border; an editable value under the mouse and an open editor field SHALL have one.

#### Scenario: High contrast [e2e]
- **WHEN** forced colours are on and `counter` is selected
- **THEN** its values have no visible border, and the field being edited has

#### Scenario: Border of a value [unit]
- **WHEN** a value is drawn with the forced-colours rules
- **THEN** its border has the colour of the ground
