## MODIFIED Requirements

### Requirement: Queue is capped and drops are counted
The hook SHALL queue at most 500 unposted events. Above that, the oldest event SHALL be dropped and counted, and the next posted batch SHALL report the count in `dropped`, after which the count resets to 0. A batch that reports drops and has no `tree-changed` event SHALL count as a tree change in the UI, because the dropped events may have held one.

#### Scenario: Overflow
- **WHEN** streaming is on and 501 events are emitted before a flush can run
- **THEN** the oldest event is not posted and the first posted batch has `dropped: 1`

#### Scenario: Dropped tree change [unit]
- **WHEN** a batch with `dropped: 3` and only timeline events arrives
- **THEN** the tree listeners are told once
