## ADDED Requirements

### Requirement: Tree stays exact under churn
After many quick structural changes, the pushed tree SHALL match a freshly read tree.

#### Scenario: Toggle stress 50 times [e2e]
- **WHEN** the Aurelia 2 fixture is loaded with `?stress` and the user presses "Toggle stress" 50 times
- **THEN** once the row count is stable, the Components count equals the count after "Refresh" and no console error was logged
