## ADDED Requirements

### Requirement: Times below a tenth of a millisecond
Wherever the Profiler prints milliseconds with one decimal, a time above 0 that rounds to 0.0 SHALL read "<0.1 ms" and an exact 0 SHALL read "0 ms".

#### Scenario: Tiny span [unit]
- **WHEN** a span lasts 0.03 ms
- **THEN** its Waterfall time reads "<0.1 ms" and its accessible name contains "<0.1 ms"

#### Scenario: Ruler start [unit]
- **WHEN** the Waterfall ruler is drawn
- **THEN** its first tick reads "0 ms"

### Requirement: Coloured changes are real changes
In the Differences table a change SHALL be coloured as slower or faster only when its size is at least 1 ms and at least 10% of the Before time (at least 1 ms when there is no Before). Other non-zero changes SHALL keep their text without the colour.

#### Scenario: Jitter [unit]
- **WHEN** a row took 10.0 ms before and 10.4 ms after
- **THEN** its change reads "+0.4 ms" without the slower colour

#### Scenario: Regression [unit]
- **WHEN** a row took 10.0 ms before and 12.0 ms after
- **THEN** its change reads "+2.0 ms" in the slower colour
