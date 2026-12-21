## MODIFIED Requirements

### Requirement: Times below a tenth of a millisecond
Wherever the Profiler prints a duration in milliseconds with one decimal, a duration below 0.05 ms, an exact 0 included, SHALL read "<0.1 ms". Chrome rounds timings to 100 µs on pages that are not cross-origin isolated, so a measured 0 is a short time, not no time. The Waterfall ruler's first tick is a position and SHALL read "0 ms".

#### Scenario: Tiny span [unit]
- **WHEN** a span lasts 0.03 ms
- **THEN** its Waterfall time reads "<0.1 ms" and its accessible name contains "<0.1 ms"

#### Scenario: Span measured as 0 [unit]
- **WHEN** a hook span starts and ends at the same rounded time
- **THEN** its Waterfall time reads "<0.1 ms", not "0 ms"

#### Scenario: Ruler start [unit]
- **WHEN** the Waterfall ruler is drawn
- **THEN** its first tick reads "0 ms"
