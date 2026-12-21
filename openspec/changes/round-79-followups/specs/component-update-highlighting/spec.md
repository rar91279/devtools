## MODIFIED Requirements

### Requirement: Write time on outlines while profiling
While the Profiler records, an outline label SHALL add the summed time of the component's binding writes (the `updateTarget` calls) in that frame as ` · <n.n> ms` after `×N`, only when the sum rounds to at least 0.1 ms. Without a Profiler recording, labels SHALL stay `<name> ×N`. The time SHALL come from the clock reads the Profiler already makes per write, so it includes the work a write starts, such as a child component's own writes; the docs SHALL say so. Aurelia 1 and 2.

#### Scenario: Label with time [unit]
- **WHEN** the Profiler records and a labelled component's two writes take 0.3 ms and 0.2 ms in one frame
- **THEN** its label reads `<name> ×2 · 0.5 ms`

#### Scenario: Label without recording [unit]
- **WHEN** the Profiler is idle and the same writes happen
- **THEN** the label reads `<name> ×2`

#### Scenario: Time too small to show [unit]
- **WHEN** the Profiler records and the two writes take 0.01 ms and 0.02 ms in one frame
- **THEN** the label reads `<name> ×2`

#### Scenario: Time in Chrome [e2e]
- **WHEN** on both fixtures Track updates is on, the Profiler records and the user clicks increment
- **THEN** the counter's outline label matches `counter ×\d+`, optionally followed by ` · \d+\.\d ms` that is never `0.0 ms`
