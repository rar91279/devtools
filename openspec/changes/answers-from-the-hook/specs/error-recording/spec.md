## ADDED Requirements

### Requirement: An error of a handler names its component
An error thrown while an event handler of a template runs SHALL carry the component whose template holds the handler, also when it reaches the window later. With nested handlers the innermost SHALL count. A rejection of an async handler SHALL stay without one. Aurelia 1 and Aurelia 2.

#### Scenario: Throwing click [unit]
- **WHEN** a click handler in `counter` throws and the window reports the error
- **THEN** its entry names `counter`

#### Scenario: Unrelated error [unit]
- **WHEN** a timer throws after that click
- **THEN** its entry names no component

#### Scenario: In Chrome [e2e]
- **WHEN** a throwing button is clicked while DevTools is open, on both fixtures
- **THEN** the rows in Problems and in the Timeline name its component
