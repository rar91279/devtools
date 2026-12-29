## ADDED Requirements

### Requirement: Dispatch in the name of an activity
An activity started by a handler that dispatches an action object with a text `type` SHALL read "<event> → dispatch <type>", in the list, the header, a saved profile and for agents.

#### Scenario: Activity of a dispatch [unit]
- **WHEN** a click runs `dispatch({ type: 'increment' })` while the Profiler records
- **THEN** the activity is named "click → dispatch increment"

#### Scenario: Old profile [unit]
- **WHEN** a file saved by rc.4 with the long name is loaded
- **THEN** it reads as before
