## ADDED Requirements

### Requirement: Live subscriber counts
While the Subscribers view is visible and recording is on, the tab SHALL keep the message log poll it uses for Messages (one read in flight, no second timer) and, when a poll returns new messages, read the messaging snapshot once, so published counts and last times follow publishes without Refresh. While hidden or paused it SHALL NOT poll.

#### Scenario: New message updates the counts [unit]
- **GIVEN** Subscribers is visible and recording
- **WHEN** a poll returns one new `counter:changed` entry
- **THEN** exactly one snapshot read follows

#### Scenario: No new messages [unit]
- **WHEN** a poll returns no new entry
- **THEN** no snapshot read follows

#### Scenario: Paused or hidden [unit]
- **WHEN** recording is paused or the tab is hidden
- **THEN** no message log poll runs

#### Scenario: Counts follow clicks [e2e]
- **WHEN** Subscribers is shown on the v2 fixture and + is clicked three times
- **THEN** the `counter:changed` row's published count reaches 3 without Refresh
