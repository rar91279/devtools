## ADDED Requirements

### Requirement: Durations on event and navigation rows
While the Timeline records, an Events row of a handled DOM event SHALL carry `duration`, the milliseconds its handler ran, and a router navigation end row SHALL carry `duration`, the milliseconds from the navigation's start to its end, on Aurelia 1 and Aurelia 2. No clock SHALL be read for this while the Timeline does not record.

#### Scenario: Event handler duration [unit]
- **GIVEN** the Timeline records the Events layer
- **WHEN** a click handler runs for 3 ms
- **THEN** its row carries a `duration` of about 3

#### Scenario: Navigation duration [unit]
- **GIVEN** the Timeline records the Navigation layer
- **WHEN** a router navigation starts at 100 ms and ends at 160 ms
- **THEN** its end row carries `duration` 60

#### Scenario: Not recording [unit]
- **WHEN** the Timeline does not record and a click handler runs
- **THEN** no row is pushed and no clock is read for it
