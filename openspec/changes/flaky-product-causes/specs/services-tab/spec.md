## ADDED Requirements

### Requirement: Services poll never sticks
A Services read that gets no answer within two poll intervals (4 s) SHALL end that poll, so the next poll reads the containers or registrations again.

#### Scenario: Read without an answer [unit]
- **GIVEN** the first `listContainers` call never resolves
- **WHEN** the timeout passes and the next poll runs
- **THEN** `listContainers` is called again, and its answer fills the list
