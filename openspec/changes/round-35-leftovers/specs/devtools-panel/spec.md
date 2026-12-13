## ADDED Requirements

### Requirement: Each tab is mounted once
The Aurelia panel SHALL hold at most one mounted instance of each tab at any time, also when the detection state changes while the inspected page reloads. A tab instance that has been detached SHALL start no timer and SHALL change no panel state afterwards, even when an asynchronous call it started before detaching resolves later.

#### Scenario: Detection flips during a reload [unit]
- **GIVEN** the panel is mounted with a detected app and the Profiler tab is active
- **WHEN** the page reloads and the detection state goes to not detected and back to detected before the earlier tab activation has settled
- **THEN** the panel has exactly one element with id `panel-profiler`, and one with each other tab id

#### Scenario: Call resolves after detaching [unit]
- **GIVEN** the Profiler tab pressed "Reload and profile" and the reload call has not resolved
- **WHEN** the tab is detached and the reload call then resolves
- **THEN** the detached instance starts no status poll and does not mark the panel as recording

#### Scenario: Reload and profile after the click loops [e2e]
- **WHEN** the measurement repeat runs the recording-cost click loops and then "Reload and profile" on either fixture
- **THEN** after every step exactly one `#panel-profiler` exists, and its record button reads "Stop" while the page records
