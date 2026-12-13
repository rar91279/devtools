## ADDED Requirements

### Requirement: Selection and service reads free their values
The hook SHALL create the debug values of an override-context read (on Elements selection) and a service-state read inside a read root, so a later read of the same root frees the values of the earlier one.

#### Scenario: Repeated override context reads [unit]
- **WHEN** `getOverrideContextForNode` is called ten times for the same node
- **THEN** the debug-value lookup holds no more entries than after the first call

#### Scenario: Repeated service polls [unit]
- **WHEN** `getServiceState` is called ten times for the same service
- **THEN** every value it stored belongs to a read root and the debug-value lookup holds no more entries than after the first call
