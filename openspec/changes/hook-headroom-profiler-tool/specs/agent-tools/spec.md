## MODIFIED Requirements

### Requirement: Tools write only one property
Only `aurelia_set_property` SHALL write app state, and only one component property; no tool SHALL call an app method, publish a message, dispatch a store action or navigate. No tool SHALL change the Timeline state, and only `aurelia_profiler` SHALL start or stop a Profiler recording. Errors SHALL be returned as `{ error }` objects.

#### Scenario: Unknown id [unit]
- **WHEN** `aurelia_component_state` or `aurelia_set_property` is executed with an id that is not in the tree
- **THEN** it returns an `error` naming the id and `aurelia_component_tree`

## ADDED Requirements

### Requirement: Profiler tool
`aurelia_profiler` SHALL take `action` `start`, `stop` or `status`, on Aurelia 1 and Aurelia 2. `start` SHALL start a Profiler recording when none runs; when one runs it SHALL start nothing and answer the status with the note "Already recording". `stop` SHALL answer `truncated` and per activity its trigger, ms and span count, masked like the other tools. `status` SHALL answer the Profiler status.

#### Scenario: Agent start and stop [unit]
- **WHEN** the Profiler is idle and an agent executes `start`, the app updates, and the agent executes `stop`
- **THEN** the stop answer lists the activities with `trigger`, `ms` and `spans`, and the Profiler is idle again

### Requirement: Agent stops only its own recording
`aurelia_profiler` `stop` SHALL stop only a recording that an agent `start` began, and otherwise SHALL stop nothing and return an `error` saying to stop it in the Aurelia panel.

#### Scenario: Panel recording left alone [unit]
- **WHEN** the panel started a recording and an agent executes `start` and then `stop`
- **THEN** `start` answers the status with the note "Already recording", `stop` returns an `error`, and the recording still runs

#### Scenario: Profiler from an agent in Chrome [e2e]
- **WHEN** an agent executes `aurelia_profiler` `start`, clicks the counter's increment button and executes `stop` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the stop answer holds at least one activity and the panel's Profiler shows no recording
