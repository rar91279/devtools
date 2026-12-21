## MODIFIED Requirements

### Requirement: Tools write only one property
Only `aurelia_set_property` SHALL write app state, and only one component property; no tool SHALL call an app method, publish a message, dispatch a store action or navigate. Only `aurelia_timeline` SHALL start or stop a Timeline recording and only `aurelia_profiler` a Profiler recording. Errors SHALL be returned as `{ error }` objects.

#### Scenario: Unknown id [unit]
- **WHEN** `aurelia_component_state` or `aurelia_set_property` is executed with an id that is not in the tree
- **THEN** it returns an `error` naming the id and `aurelia_component_tree`

### Requirement: Timeline rows tool
`aurelia_timeline_rows` SHALL return the last `limit` Timeline rows (default 100, at most 500), of one `layer` when given, each with its id, time, layer, title, `componentId`, component name, duration, payload, `detail` and cause, masked as above, and SHALL say when the Timeline is not recording.

#### Scenario: Not recording [unit]
- **WHEN** the Timeline is not recording and an agent executes `aurelia_timeline_rows`
- **THEN** the result has `recording: false` and a note to start it with `aurelia_timeline` or in the Aurelia panel

#### Scenario: Row fields and layer [unit]
- **WHEN** the Timeline holds an `events` row of `aui-3` with a `detail` and a `warnings` row, and an agent executes `aurelia_timeline_rows` with `layer` `events`
- **THEN** only the `events` row is returned, with `componentId` `aui-3` and its `detail`

#### Scenario: Hiding off [unit]
- **WHEN** the hook received an empty pattern and a row payload holds `token: "x"`
- **THEN** the row's payload holds `token: "x"`

## ADDED Requirements

### Requirement: Timeline recording tool
`aurelia_timeline` SHALL take `action` `start`, `stop` or `status`, on Aurelia 1 and 2. `start` SHALL start a Timeline recording with the layers the hook holds, or answer "Already recording"; `stop` SHALL stop only a recording an agent began, else return an `error`, and a panel stop SHALL end the agent's claim; `status` SHALL answer `recording` and `layers`. The panel SHALL show a recording an agent started.

#### Scenario: Agent Timeline start and stop [unit]
- **WHEN** the Timeline is idle and an agent executes `start`, then `stop`
- **THEN** the hook records between the two and is idle after `stop`

#### Scenario: Panel Timeline left alone [unit]
- **WHEN** the panel started a Timeline recording and an agent executes `start` and then `stop`
- **THEN** `start` answers "Already recording", `stop` returns an `error`, and the recording still runs

#### Scenario: Timeline from an agent in Chrome [e2e]
- **WHEN** an agent executes `aurelia_timeline` `start`, clicks increment, reads `aurelia_timeline_rows` and executes `stop` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the rows hold the click with a `componentId`, and the panel's Timeline shows no recording after the stop

### Requirement: Profiler stop details
`aurelia_profiler` `stop` SHALL add per activity its `slowest` span (`kind`, `label`, `name`, `componentId`, `ms`) and, when there are any, the recording's slow interactions (`type`, `target`, `componentName`, `ms`), masked like the other tools.

#### Scenario: Slowest span [unit]
- **WHEN** an agent stops a recording whose activity holds a 5 ms and a 40 ms span
- **THEN** the activity's `slowest` is the 40 ms span with its kind, label and ms
