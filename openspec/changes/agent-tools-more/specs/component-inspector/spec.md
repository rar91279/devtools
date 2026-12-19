## ADDED Requirements

### Requirement: Causes in the Errors section
Each error in the inspector's Errors section that has `causes` SHALL show one muted line "Cause: <message>" per cause, in order, under its message.

#### Scenario: Causes in the Errors section [unit]
- **WHEN** the selected component has an error with `causes: ['network down']`
- **THEN** the error shows the line "Cause: network down" under its message
