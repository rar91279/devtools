## ADDED Requirements

### Requirement: No tree announcement after an own edit
The Components tab SHALL NOT announce "Tree updated, N components." for a component count change within 1 s after the panel wrote a value; later count changes SHALL be announced as before.

#### Scenario: Edit changes the count [unit]
- **WHEN** the panel writes a value and the tree count changes 300 ms later
- **THEN** nothing is announced

#### Scenario: Later change [unit]
- **WHEN** the tree count changes 1.5 s after the last write
- **THEN** "Tree updated, N components." is announced
