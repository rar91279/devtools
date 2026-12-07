## ADDED Requirements

### Requirement: Aurelia 1 resolver key registration name
An Aurelia 1 dependency whose key is a resolver key (`Lazy.of`, `All.of`, `Optional.of`, `Factory.of`, `NewInstance.of`) SHALL carry `registrationName`, the inner key name the Services tab lists. The inspector's Show in Services SHALL select `registrationName` when it is set and `name` otherwise, without parsing the label.

#### Scenario: Resolver key [unit]
- **WHEN** a v1 class injects `NewInstance.of(ScopedCounter)` and the user activates its Show in Services
- **THEN** the dependency is named `NewInstance.of(ScopedCounter)` with `registrationName` `ScopedCounter`, and `ScopedCounter` is selected

#### Scenario: Plain key [unit]
- **WHEN** the user activates Show in Services on a dependency `EventAggregator` without `registrationName`
- **THEN** `EventAggregator` is selected
