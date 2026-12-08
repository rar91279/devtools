## ADDED Requirements

### Requirement: Own update time inside activation spans
While profiling, the profiler SHALL note for each binding update the span open at that moment, and at snapshot SHALL give each activation-family span `ownUpdates`: the update time of its own component's bindings that ran inside it, on Aurelia 1 and Aurelia 2. Updates of other components' bindings SHALL NOT count in it. A saved profile SHALL accept `ownUpdates` only as a finite number of 0 or more and SHALL load without it.

#### Scenario: Own updates in binding [unit]
- **WHEN** a component's `binding` hook updates its own bindings for 5 ms while recording
- **THEN** its activation span has `ownUpdates` 5

#### Scenario: Child updates stay with the child [unit]
- **WHEN** a parent's hook causes a child component's bindings to update for 3 ms
- **THEN** the parent's span has no `ownUpdates` from them and the child's Updates hold the 3 ms

#### Scenario: Saved profile field [unit]
- **WHEN** a profile file has a span with `ownUpdates: "5"`
- **THEN** it is rejected; a span without the field loads
