## ADDED Requirements

### Requirement: Getter chains
A getter of the component that a binding, watcher or another getter reads SHALL have a chain with `getter: true` and `reads`, the own properties it reads: on Aurelia 2 the view-model keys its existing getter observer observes, on Aurelia 1 the root names of its `@computedFrom` dependencies (an empty list when it has none). Building it SHALL NOT run a getter or create an observer. Getter chains SHALL come after the plain property chains and before foreign paths. Aurelia 1 and Aurelia 2.

#### Scenario: Aurelia 2 getter [unit]
- **GIVEN** a v2 view-model whose `get doubled()` is observed (an instance accessor with a getter observer reading `value`) and is read by a binding
- **WHEN** its data flow is built
- **THEN** the `doubled` chain has `getter: true` and `reads: ['value']`, and its `to` lists the binding

#### Scenario: Aurelia 1 getter [unit]
- **GIVEN** a v1 view-model whose get-only `initials` has `@computedFrom('name')` and is read by a binding
- **WHEN** its data flow is built
- **THEN** there is an `initials` chain with `getter: true` and `reads: ['name']`, and the getter did not run
