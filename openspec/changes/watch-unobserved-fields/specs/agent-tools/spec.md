## ADDED Requirements

### Requirement: Agents create no observer unasked
An agent SHALL be able to watch a field that Aurelia does not observe only while "Let AI agents change the app" is on. Otherwise the answer SHALL say that the field is not observed and name that setting.

#### Scenario: Switch off [unit]
- **WHEN** an agent watches `internalNote` while the setting is off
- **THEN** the answer names the setting and the field is still a data property
