## ADDED Requirements

### Requirement: Unrecorded handlers keep inner causes
An event handler that the hook wraps but for which it pushes no Events row (the Events layer is off while warnings, the performance track or the profiler open the wrapper) SHALL NOT count as a recorded handler. A cause started inside it, such as a publish, SHALL stay the cause of the later rows of the task after the handler returns. Aurelia 1 and Aurelia 2.

#### Scenario: Publish then write with the performance track on [unit]
- **WHEN** the Timeline records the event-bus layer without the events layer, the performance track is on, and a click handler publishes `saved` and then a row follows
- **THEN** that row's `cause` is the `saved` publish row

#### Scenario: Publish with only bus and warnings [unit]
- **WHEN** only the event-bus and warnings layers record and a click handler publishes `saved`
- **THEN** after the handler the held cause is `{ rowId: <publish row id>, label: 'publish saved' }`
