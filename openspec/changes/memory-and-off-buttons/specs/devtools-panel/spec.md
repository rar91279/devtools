## ADDED Requirements

### Requirement: Clear says when nothing is there
In every tab with Clear, its title SHALL begin with "Nothing to clear" while there is nothing to clear.

#### Scenario: Empty log [unit]
- **WHEN** the Messages log is empty
- **THEN** the title of Clear begins with "Nothing to clear"
