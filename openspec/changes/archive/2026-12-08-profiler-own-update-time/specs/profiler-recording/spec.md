## ADDED Requirements

### Requirement: Own update time inside activation spans
While profiling, the profiler SHALL note for each binding update the span on top of its owner stack (an activation, a hook, a router hook or a template row), and at snapshot SHALL give that span `ownUpdates`: the update time of its own component's bindings that ran while it was on top, on Aurelia 1 and Aurelia 2. Updates of other components' bindings, and updates while no span is on top, SHALL NOT count in it.

#### Scenario: Own updates in binding [unit]
- **WHEN** a component's own bindings update for 5 ms inside its activation while recording
- **THEN** its activation span has `ownUpdates` 5

#### Scenario: Own updates in a hook [unit]
- **WHEN** an Aurelia 1 `bind` hook updates its component's bindings for 4 ms
- **THEN** the `bind` hook span has `ownUpdates` 4

#### Scenario: Child updates stay with the child [unit]
- **WHEN** a parent's hook causes a child component's bindings to update for 3 ms
- **THEN** the parent's span has no `ownUpdates` from them and the child's Updates hold the 3 ms

### Requirement: Saved own update time
A saved profile SHALL accept a span's `ownUpdates` only as a finite number of 0 or more and SHALL load a span without it.

#### Scenario: Saved profile field [unit]
- **WHEN** a profile file has a span with `ownUpdates: "5"`
- **THEN** it is rejected; a span without the field loads
