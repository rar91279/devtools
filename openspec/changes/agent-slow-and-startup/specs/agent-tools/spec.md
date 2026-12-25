## ADDED Requirements

### Requirement: What a slow activity waited for
`aurelia_profiler` `stop` SHALL name per activity the requests its components waited for, longest first, at most 3, each with its address, time, status and the component that waited, as the Profiler tab attributes them. Hidden query values SHALL be `[hidden]`.

#### Scenario: Waiting for a request [e2e]
- **WHEN** an agent records the navigation to the routed `user-detail` on both fixtures
- **THEN** the activity names the request and how long it was waited for

### Requirement: Record from the start of the page
`aurelia_profiler` `start` with `reload` SHALL answer, reload the page once and record the Profiler and the Timeline from its start; the `stop` SHALL end both. `stop` with a component's name SHALL give the steps of its first activation as Measure startup shows them. While the Profiler or the Timeline records, it SHALL return an `error` and not reload.

#### Scenario: Startup [e2e]
- **WHEN** an agent starts with `reload`, waits for the page and stops with `component` `app`, on both fixtures
- **THEN** the page was reloaded once and the answer lists the steps in the order they ran, with total and children

#### Scenario: Unknown component [unit]
- **WHEN** no component of that name started while recording
- **THEN** the answer holds the activities and says that the component did not start

#### Scenario: Panel records [unit]
- **WHEN** the user records in the Profiler and an agent starts with `reload`
- **THEN** it returns an `error` and the page is not reloaded

### Requirement: Compare with the previous recording
`aurelia_profiler` `stop` with `compare` SHALL give the largest changes against the agent's previous recording, by the rule of the Profiler's Compare, also after a reload of the same origin. The previous recording SHALL be held only in memory, by the page and by DevTools, SHALL NOT be written to a storage, SHALL NOT reach another origin and SHALL be gone when DevTools closes.

#### Scenario: Slower after a change [unit]
- **WHEN** the second recording of the same click takes 40 ms longer in `user-list`
- **THEN** the first change names `user-list` with both times

#### Scenario: Nothing before [unit]
- **WHEN** there is no previous recording, or it was too large to keep
- **THEN** the answer says so and still holds the activities

#### Scenario: Other origin [unit]
- **WHEN** the page goes to another origin
- **THEN** the previous recording is dropped

### Requirement: Claim over a reload
A Timeline or Profiler recording that an agent began and that goes on after a reload SHALL still be the agent's, so its `stop` ends it. A recording the user began SHALL stay the user's.

#### Scenario: Reload in between [e2e]
- **WHEN** an agent starts the Timeline while its tab is open, the page reloads and the agent stops
- **THEN** the recording ends on both fixtures

#### Scenario: User's recording [unit]
- **WHEN** the user started the recording, the page reloads and an agent stops
- **THEN** it returns the `error` and the recording runs on

## MODIFIED Requirements

### Requirement: Tools write only one property
Only `aurelia_set_property` SHALL write app state, and only one component property; no tool SHALL call an app method, publish a message, dispatch a store action or navigate, and only `aurelia_profiler` `start` with `reload` SHALL reload the page. Only `aurelia_timeline` SHALL start or stop a Timeline recording, apart from the one that comes with that reload, and only `aurelia_profiler` a Profiler recording. Errors SHALL be returned as `{ error }` objects.

#### Scenario: Unknown id [unit]
- **WHEN** `aurelia_component_state` or `aurelia_set_property` is executed with an id that is not in the tree
- **THEN** it returns an `error` naming the id and `aurelia_component_tree`
