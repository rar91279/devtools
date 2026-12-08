## MODIFIED Requirements

### Requirement: Message recording
The tab SHALL turn the hook's message recording on when the panel opens, and SHALL read only messages newer than the last one it has when the hook notifies that messages were logged, when the tab is shown, after a page navigation and after Clear or Resume, while the Messages view is visible; it SHALL NOT read on a timer. It SHALL keep at most 500 messages. A full page load SHALL clear the list and read the new page from the start.

#### Scenario: Incremental reads (unit)
- **WHEN** a read follows one that ended at seq 1
- **THEN** it asks for messages after seq 1 and puts the new ones on top

#### Scenario: Snapshot reads do not stop the log (unit, fake timers)
- **WHEN** the Subscribers snapshot is refreshed while Messages is visible and a message-logged notice arrives
- **THEN** the message log is read once, and notices cause no read while the tab is hidden

#### Scenario: Overlapping reads (unit)
- **WHEN** two reads run at the same time
- **THEN** each message is added once

#### Scenario: Idle view makes no reads [unit]
- **WHEN** the Messages view is visible and nothing is published for 5 s
- **THEN** no message log read is made

#### Scenario: Notice during a read [unit]
- **WHEN** a message-logged notice arrives while a read is in flight
- **THEN** exactly one more read follows when it ends

#### Scenario: Read after a new page answers [unit, e2e]
- **WHEN** the read after a full page load finds no hook yet
- **THEN** the log is read again once the new page answers the messaging snapshot, and later publishes appear within a second

### Requirement: Live subscriber counts
While the Subscribers view is visible and recording is on, the tab SHALL read the message log on each message-logged notice (one read in flight) and, when a read returns new messages, read the messaging snapshot once, so published counts and last times follow publishes without Refresh. While hidden or paused it SHALL NOT read the log.

#### Scenario: New message updates the counts [unit]
- **GIVEN** Subscribers is visible and recording
- **WHEN** a read returns one new `counter:changed` entry
- **THEN** exactly one snapshot read follows

#### Scenario: No new messages [unit]
- **WHEN** a read returns no new entry
- **THEN** no snapshot read follows

#### Scenario: Paused or hidden [unit]
- **WHEN** recording is paused or the tab is hidden
- **THEN** no message log read runs

#### Scenario: Counts follow clicks [e2e]
- **WHEN** Subscribers is shown on the v2 fixture and + is clicked three times
- **THEN** the `counter:changed` row's published count reaches 3 without Refresh
