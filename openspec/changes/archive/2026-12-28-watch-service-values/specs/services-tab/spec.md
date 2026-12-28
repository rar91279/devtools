## ADDED Requirements

### Requirement: Watched values in State
The header of State SHALL read "<n> watched" while values of the service are watched, and nothing at zero. The badge of a row SHALL be right after every read.

#### Scenario: Read again [unit]
- **WHEN** a value logs changes and the tab reads the service again
- **THEN** the row still shows "logs changes" and the header "1 watched"
