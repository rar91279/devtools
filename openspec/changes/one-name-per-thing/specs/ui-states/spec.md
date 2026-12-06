## ADDED Requirements

### Requirement: Round 10 state texts
Empty, loading and error texts SHALL say what is missing and what happens next, with the `…` character: Store "Loading store…", "Time travel is off: this store does not keep past states.", "This store does not keep the state of past actions.", "Could not read the store."; Router "Select a route to see its config, params and hooks.", "No params", "No query params", "No data"; Reactivity "This component has no getters that depend on observed values."; Profiler column "Waiting".

#### Scenario: Router detail empty [unit]
- **WHEN** the Router tab shows no selected route
- **THEN** the detail says "Select a route to see its config, params and hooks."

#### Scenario: Store loading [unit]
- **WHEN** the Store tab waits for its first snapshot
- **THEN** it says "Loading store…"
