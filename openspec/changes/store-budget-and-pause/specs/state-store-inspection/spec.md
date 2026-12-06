## MODIFIED Requirements

### Requirement: Bounded log
Each store's log SHALL keep at most the Timeline buffer size (the `configureTimeline` setting, 50-5000; 500 when it was never configured) records. When full, the oldest record after row 0 SHALL be dropped. Row 0 (`@init` or `@attached`) SHALL never be dropped. The state kept with the records SHALL also follow the state size budget.

#### Scenario: Cap reached
- **WHEN** `configureTimeline({ bufferSize: 50 })` was called and 52 actions are dispatched
- **THEN** the log holds 50 records: `@init` and actions 4 to 52 with their original indices

#### Scenario: Default size
- **WHEN** `configureTimeline` was never called
- **THEN** the buffer size is 500

#### Scenario: State of a dropped record
- **WHEN** `getStoreState(name, index)` is called for an index that was dropped
- **THEN** it returns `{ error: 'not-kept' }`

## ADDED Requirements

### Requirement: State size budget
Each store SHALL keep at most 8 MiB of state JSON (sum of the JSON string lengths). Past it, the oldest records after row 0 SHALL lose their state and get `stateDropped: true`, keeping their action and index; row 0, the newest record and the current record (after a jump) SHALL keep their state. When the new or the previous state JSON is longer than 1 MiB, the record SHALL get `tooLarge: true` and no `changes`, and no diff SHALL be computed.

#### Scenario: Budget [unit]
- **WHEN** 20 actions are dispatched on a store whose state JSON is 1 MiB + 1 character long
- **THEN** the sum of kept JSON lengths is at most 8 MiB plus one state, row 0 and the last record have state, the dropped ones have `stateDropped: true`, and `getStoreState` for a dropped one returns `{ error: 'not-kept' }`

#### Scenario: No diff for large states [unit]
- **WHEN** an action changes a 2 MiB state
- **THEN** the record has `tooLarge: true`, no `changes`, and `diffStates` was not called

### Requirement: Pause recording actions
`configureStoreLog({ recording: false })` SHALL stop copying, comparing and logging actions for every store until `configureStoreLog({ recording: true })` or a new document. It SHALL return `{ ok: true }`.

#### Scenario: Paused [unit]
- **WHEN** recording is turned off and 3 actions are dispatched, then it is turned on and 1 action is dispatched
- **THEN** the log has one new record and `JSON.stringify` was not called for the 3 paused actions
