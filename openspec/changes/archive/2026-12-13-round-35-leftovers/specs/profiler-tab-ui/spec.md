## ADDED Requirements

### Requirement: Recording state from the page on mount
When the Profiler tab mounts with an app (not for a file only), it SHALL ask the page hook whether a recording runs. While the page records, the tab SHALL show "Stop" and the live recording text and poll the status as after "Record"; it SHALL never show "Record" while the page records. When the page does not record, or the call fails, the tab SHALL stay in its idle state.

#### Scenario: Mount while the page records [unit]
- **GIVEN** the host answers `getProfilingStatus` with `recording: true` and 3 activities
- **WHEN** the Profiler tab mounts
- **THEN** the record button reads "Stop", the live text reads "Recording… 0 s, 3 activities", and the status is polled

#### Scenario: Mount while idle [unit]
- **GIVEN** the host answers `getProfilingStatus` with `recording: false`
- **WHEN** the Profiler tab mounts
- **THEN** the record button reads "Record" and no status poll runs

#### Scenario: Mount for a file only [unit]
- **WHEN** the Profiler tab mounts to show a saved profile without an app
- **THEN** `getProfilingStatus` is not called

#### Scenario: The unloading page answers after Reload and profile [unit]
- **GIVEN** the user pressed "Reload and profile"
- **WHEN** the status poll is answered "not recording" before the reloaded page has answered "recording"
- **THEN** the tab keeps showing "Stop" and does not stop; a "not recording" answer after that stops as before
