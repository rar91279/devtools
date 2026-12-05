## ADDED Requirements

### Requirement: Plain branch label
Actions on an earlier branch SHALL be labelled "Earlier branch: you jumped back and dispatched again, so these actions are no longer on the current path.".

#### Scenario: Branch after time travel [unit]
- **WHEN** the user jumps back and dispatches a new action
- **THEN** the older later actions carry that label
