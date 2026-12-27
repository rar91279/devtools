## ADDED Requirements

### Requirement: One notation
Every tab, the inspector and the texts agents get from the same modules SHALL write durations as "300 ms", "2.8 ms" and "<0.1 ms", numbers from 1,000 on as "2,025", percent as "12 %", sizes in MB of 1,000,000 bytes, the root container as "Root container", a component by its name without brackets and a slot with content as "filled". The functions SHALL stand once, in `src/shared`.

#### Scenario: Same number in two tabs [unit]
- **WHEN** Memory and the Profiler show 2025
- **THEN** both read "2,025"

#### Scenario: Same duration in two tabs [unit]
- **WHEN** the Timeline and the Profiler show 300.4 ms and 0.04 ms
- **THEN** both read "300 ms" and "<0.1 ms"

#### Scenario: Search for a large number [unit]
- **WHEN** a Timeline row ends with "(2,025 times)" and the filter is "2025"
- **THEN** the row is shown

### Requirement: What One notation leaves alone
Values of the app, tags of elements such as "<div>", the labels drawn on the page and the texts in Chrome's Performance panel SHALL keep their own form.

#### Scenario: Value of a property [unit]
- **WHEN** the inspector shows a property with the value 2025
- **THEN** it reads "2025"
