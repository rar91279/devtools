## ADDED Requirements

### Requirement: Late poll answer dropped
Each Services read SHALL carry a number. An answer from a read that is no longer the latest SHALL be dropped before it changes the container list, the registrations or the selection.

#### Scenario: Timed-out read answers late [unit]
- **GIVEN** a `listContainers` read times out and the next poll's read answers with the current containers
- **WHEN** the first read answers afterwards with older containers
- **THEN** the list and the selected container stay as the newer read left them
