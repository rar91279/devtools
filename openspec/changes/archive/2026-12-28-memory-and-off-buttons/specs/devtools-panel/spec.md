## ADDED Requirements

### Requirement: Clear says when nothing is there
In every tab with Clear (Ctrl+L), its title SHALL be "Nothing to clear (Ctrl+L)" while there is nothing to clear, from one function in `src/shared/sentences.ts`. When Clear is off for another reason, such as a snapshot being taken, the title SHALL keep saying what Clear does.

#### Scenario: Empty log [unit]
- **WHEN** the Messages log is empty
- **THEN** the title of Clear is "Nothing to clear (Ctrl+L)"

#### Scenario: Snapshot being taken [unit]
- **WHEN** one snapshot is shown and the next is being taken
- **THEN** Clear is disabled and its title is "Clear snapshots and creations (Ctrl+L)"
