## ADDED Requirements

### Requirement: Recording tool actions
The Profiler and Timeline recording tools SHALL accept `start`, `stop` and `status`, their descriptions SHALL name all three, and any other action SHALL answer `{ error: 'action must be start, stop or status' }`. An element argument that is not an element of the top page SHALL answer "element is in an iframe or not an element; use an element of the top page".

#### Scenario: Wrong action [unit]
- **WHEN** an agent calls the Timeline tool with action `end`
- **THEN** it answers the error and recording is unchanged
