## ADDED Requirements

### Requirement: Store log right after Record origins is turned on
When Record origins is turned on and the Store tab is opened right after, the Store tab SHALL list the store's records (at least `@init`) as it does with the setting off, on Aurelia 1 and Aurelia 2.

#### Scenario: Aurelia 1 store with Record origins turned on first [e2e]
- **GIVEN** the panel is open on the Aurelia 1 fixture
- **WHEN** Record origins is turned on and the Store tab is shown at once, 30 times in a row on a fresh DevTools each
- **THEN** the Store list reads `@init` within 10 s every time, and after "Add todo" it reads `addTodo`, `@init`
