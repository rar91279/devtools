## ADDED Requirements

### Requirement: Duration timing cost
Timing a handled event or a router navigation for its row's `duration` SHALL read the clock only when a row was pushed or the Performance track records, and SHALL keep Timeline recording within 15% of the round 30 build (`8cc1a3a6`) in an interleaved same-hour measurement (500 counter clicks, median of 7) on Aurelia 1 and Aurelia 2.

#### Scenario: No row, no clock [unit]
- **GIVEN** the Timeline records only the Navigation layer and the Performance track is off
- **WHEN** a click handler runs
- **THEN** the Timeline clock is not read for it and the handler's result is passed through

#### Scenario: Interleaved cost [manual]
- **WHEN** the hooks of `8cc1a3a6` and of this change are measured in turn, A, B, A, B, on both fixtures
- **THEN** Timeline recording in B is at most 15% above A, or B is faster in at least two of four pairs
