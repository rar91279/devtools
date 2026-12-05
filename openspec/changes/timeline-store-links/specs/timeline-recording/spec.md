## ADDED Requirements

### Requirement: Weak target reference per DOM event row
For each recorded `events` row whose target is an `Element`, the hook SHALL keep a `WeakRef` to that element keyed by the row id, delete it when the row leaves the buffer and on Clear, and never hold more entries than the buffer size. `getTimelineTarget(rowId)` SHALL return the element while it is connected to the document, else `{ error: 'gone' }`.

#### Scenario: Target kept for a recorded click [unit]
- **WHEN** a click on `button#save` is recorded and `getTimelineTarget` is called with its row id
- **THEN** it returns that button

#### Scenario: Removed element [unit]
- **WHEN** the button is removed from the document
- **THEN** `getTimelineTarget` returns `{ error: 'gone' }`

#### Scenario: Bounded by the buffer [unit]
- **WHEN** the buffer size is 100 and 150 event rows are recorded, then Clear runs
- **THEN** at most 100 references exist after the 150 rows and none after Clear

### Requirement: Store actions on the Timeline clock
The hook SHALL time store action records with the Timeline's clock (`performance.timeOrigin + performance.now()`), so `StoreActionRecord.t` and `TimelineRow.t` are directly comparable.

#### Scenario: Same clock [unit]
- **WHEN** a store action and a Timeline row are recorded with a fake clock at the same moment
- **THEN** both have the same `t`
