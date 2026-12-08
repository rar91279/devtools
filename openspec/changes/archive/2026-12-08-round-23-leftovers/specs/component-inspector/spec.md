## ADDED Requirements

### Requirement: Errors pushed during a load are kept
When an error for the shown component is pushed while the inspector is loading the component's error log, the inspector SHALL keep it: the shown list SHALL be the loaded errors plus the pushed ones not in them, each once, newest first, at most 200.

#### Scenario: Push during the load [unit]
- **WHEN** an error is pushed after the error log read started and before it answered, and the answer does not hold it
- **THEN** the Errors section shows it on top after the answer

#### Scenario: Push also in the answer [unit]
- **WHEN** a pushed error is also in the answer
- **THEN** it is shown once
