## ADDED Requirements

### Requirement: Turn on only turns on
The "Turn on" button in the inspector's Updates section SHALL set Track updates on and never off, on the Elements sidebar and the Aurelia panel. Alt+U SHALL keep toggling.

#### Scenario: Pressed twice [unit]
- **GIVEN** Track updates is off
- **WHEN** the "Turn on" handler runs twice
- **THEN** Track updates is on

#### Scenario: Already on [unit]
- **GIVEN** Track updates was turned on in another surface and the inspector has not re-rendered yet
- **WHEN** the "Turn on" handler runs
- **THEN** Track updates stays on
