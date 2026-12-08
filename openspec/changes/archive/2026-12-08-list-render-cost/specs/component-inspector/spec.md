## ADDED Requirements

### Requirement: Errors section keeps the newest 200
The inspector SHALL keep at most 200 errors for the shown component, the newest ones, newest first, and SHALL add pushed errors without rebuilding the rows already shown.

#### Scenario: 300 errors [unit]
- **WHEN** 300 errors are pushed for the selected component
- **THEN** the Errors section lists 200, newest first
