## ADDED Requirements

### Requirement: Small words stand on the line
In every row of the inspector small words (mode, kind, event, badge) SHALL share the baseline of the name, and a row of one line SHALL be 20px high whether or not it holds hidden buttons.

#### Scenario: Baseline [e2e]
- **WHEN** the bindings and bindables of `counter` are shown on both fixtures
- **THEN** the baselines of name and mode differ by less than 0.5px, and rows with and without an event are 20px high
