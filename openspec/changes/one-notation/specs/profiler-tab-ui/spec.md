## MODIFIED Requirements

### Requirement: Differences table
In comparison mode a table "Differences" with the columns "Component", "Step", "Before", "After", "Change" SHALL replace the waterfall: one row per component, row kind and label with summed durations, "–" for a missing side, changes as "+12 ms", "−4.0 ms" or "0 ms", largest absolute change first, at most 200 rows then "and <n> more". Rows with a 0 ms change SHALL fold into one muted last row "<n> unchanged"; Step SHALL not repeat the component name; there SHALL be no "Slow interactions" row.

#### Scenario: Rows [unit]
- **GIVEN** `user-detail` `loading` took 10 ms before and 22.3 ms after, and `user-card` `attached` exists only before with 4 ms
- **THEN** the first row is `user-detail`, `loading`, "10 ms", "22 ms", "+12 ms" and the `user-card` row shows "4.0 ms", "–", "−4.0 ms"

#### Scenario: Cap [unit]
- **WHEN** 212 keys differ
- **THEN** 200 rows are shown and "and 12 more"

#### Scenario: In Chrome [e2e]
- **WHEN** the user records a click on User 1, saves, records it again and compares with the saved file
- **THEN** the Differences table has a `user-detail` row with a Before and an After time, or that row folded into "<n> unchanged" when both runs took the same time

### Requirement: Times below a tenth of a millisecond
Durations follow "One notation" of `devtools-panel`: a duration below 0.05 ms, an exact 0 included, SHALL read "<0.1 ms". Chrome rounds timings to 100 µs on pages that are not cross-origin isolated, so a measured 0 is a short time, not no time. The Waterfall ruler's first tick is a position and SHALL read "0 ms". Long frames and slow interactions, whose times Chrome gives in whole milliseconds, SHALL read as whole milliseconds, "8 ms".

#### Scenario: Tiny span [unit]
- **WHEN** a span lasts 0.03 ms
- **THEN** its Waterfall time reads "<0.1 ms" and its accessible name contains "<0.1 ms"

#### Scenario: Span measured as 0 [unit]
- **WHEN** a hook span starts and ends at the same rounded time
- **THEN** its Waterfall time reads "<0.1 ms", not "0 ms"

#### Scenario: Ruler start [unit]
- **WHEN** the Waterfall ruler is drawn
- **THEN** its first tick reads "0 ms"

### Requirement: Waterfall row duration
Each waterfall row SHALL end its name cell with the span's duration as muted text ("12 ms"); the name SHALL ellipsize before it.

#### Scenario: Row text [unit]
- **WHEN** a 12 ms `user-detail` activate row is rendered
- **THEN** its name cell ends with "12 ms" in a muted span
