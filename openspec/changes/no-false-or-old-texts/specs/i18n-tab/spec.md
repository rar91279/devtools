## ADDED Requirements

### Requirement: Empty Missing view points to Keys
Without rows and while not recording, the Missing view SHALL say "Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys."

#### Scenario: Not recording [unit]
- **WHEN** the Missing view is opened before any recording
- **THEN** it shows that text
