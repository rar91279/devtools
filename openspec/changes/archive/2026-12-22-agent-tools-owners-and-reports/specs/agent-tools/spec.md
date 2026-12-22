## ADDED Requirements

### Requirement: Owners in the state tool
`aurelia_component_state` SHALL add `owners`, the component's ancestors in the component tree, root first, each with `id` and `name`, as the `definition` area gives them. `aurelia_set_property` SHALL NOT read the component tree.

#### Scenario: Owners of counter [unit]
- **WHEN** an agent executes `aurelia_component_state` for a `counter` inside `app`
- **THEN** the answer has `owners` `[{ id: <app id>, name: 'app' }]` next to its bindables and properties

### Requirement: Profiler stop report per activity
`aurelia_profiler` `stop` SHALL add per activity, when the Profiler has them, `cause` (the cause label of an update activity), `components` (at most 5 components by their own time in the activity, each `componentId`, `name`, `ms`) and `bindings` (at most 3 slowest bindings of its update spans, each `expression`, `target`, `ms`, `count`), and each slow interaction SHALL add `componentId`. Everything SHALL be masked like the other tools. Tool descriptions SHALL stay at most 200 characters.

#### Scenario: Activity report [unit]
- **GIVEN** an agent's recording with one update activity caused by a click, with spans of three components and update spans listing four bindings
- **WHEN** the agent executes `stop`
- **THEN** that activity has `cause` with the click's label, `components` with the three components by own time, and `bindings` with the three slowest bindings
