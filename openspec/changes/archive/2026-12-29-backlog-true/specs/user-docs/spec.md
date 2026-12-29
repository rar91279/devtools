## ADDED Requirements

### Requirement: The backlog says what is left
At the end of a round every row of `docs/team/backlog.md` that was built, merged into another or found wrong SHALL say so with the commit or the proof. Two rows SHALL NOT describe the same open point.

#### Scenario: Row built later [unit]
- **WHEN** a row of an older round was built by a later one
- **THEN** its state names that round or commit

#### Scenario: Same point twice [unit]
- **WHEN** two rows describe the same open point
- **THEN** one is left open and the other names it
