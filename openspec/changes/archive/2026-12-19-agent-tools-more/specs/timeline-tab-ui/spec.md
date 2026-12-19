## ADDED Requirements

### Requirement: Causes in the error row detail
An error row whose error has `causes` SHALL show one "Cause: <message>" line per cause, in order, after the message in the Event section.

#### Scenario: Causes in the error row detail [unit]
- **WHEN** an error row with `causes: ['network down', 'socket closed']` is selected
- **THEN** the detail shows "Cause: network down" and then "Cause: socket closed"
