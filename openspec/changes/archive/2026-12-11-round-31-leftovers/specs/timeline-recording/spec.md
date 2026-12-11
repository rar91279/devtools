## ADDED Requirements

### Requirement: Duration timing cost
Timing a handled event or a router navigation for its row's `duration` SHALL read the clock only when a row was pushed or the Performance track records, and Timeline recording SHALL show no real rise against the round 30 build (`8cc1a3a6`) in an interleaved same-hour measurement (500 counter clicks, median of 7) on Aurelia 1 and Aurelia 2. A real rise is B more than 15% slower than A on a fixture and B slower in at least three of four interleaved pairs.

#### Scenario: No row, no clock [unit]
- **GIVEN** the Timeline records only the Navigation layer and the Performance track is off
- **WHEN** a click handler runs
- **THEN** the Timeline clock is not read for it and the handler's result is passed through

#### Scenario: Interleaved cost [manual]
- **WHEN** the hooks of `8cc1a3a6` and of this change are measured in turn, A, B, A, B, on both fixtures
- **THEN** on neither fixture is B more than 15% slower than A and slower in at least three of four pairs
