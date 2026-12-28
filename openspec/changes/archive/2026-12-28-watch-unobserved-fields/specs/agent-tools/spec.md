## ADDED Requirements

### Requirement: Agents create no observer unasked
An agent SHALL be able to watch a field that Aurelia does not observe only while "Let AI agents change the app" is on. Otherwise the answer SHALL say that the field is not observed and name that setting.

#### Scenario: Switch off [unit]
- **WHEN** an agent watches `internalNote` while the setting is off
- **THEN** the answer names the setting and the field is still a data property

#### Scenario: Switch on [unit]
- **WHEN** an agent watches `internalNote` while the setting is on and the app writes it
- **THEN** a row holds the old and new value

## MODIFIED Requirements

### Requirement: What an agent's recording leaves behind
The end of the recording, by the agent, the panel or DevTools closing, SHALL end the watch and the tracking the agent started and nothing the user turned on. A property to watch that is hidden, excluded from the Timeline or not to be observed SHALL be refused with an `error`, and nothing SHALL start.

#### Scenario: Refused watch [unit]
- **WHEN** an agent executes `start` with `watch` on `password`, or on a getter nothing observes
- **THEN** the result is an `error` that says why, and the Timeline does not record
