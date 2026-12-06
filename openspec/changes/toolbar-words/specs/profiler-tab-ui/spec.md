## ADDED Requirements

### Requirement: Profiler toolbar with words
The Profiler toolbar SHALL have a Record toggle (`aria-pressed`, visible text "Record" or "Stop", `aria-keyshortcuts="Control+E"`) and a "Clear" button (title "Clear the profile"), disabled while there is no profile or while recording. "Flame graph" and "Ranked" SHALL be rendered only while a profile is shown. Ctrl+E SHALL toggle recording only while the Profiler tab is active.

#### Scenario: First visit [unit]
- **WHEN** the Profiler tab opens without a profile
- **THEN** Clear is disabled and there is no "Flame graph" or "Ranked" button

#### Scenario: Recording [e2e]
- **WHEN** the user presses Record, clicks the fixture's increment button twice and presses Stop
- **THEN** the button read "Stop" while recording, and the Flame graph shows a bar "counter update <ms> ms"

## REMOVED Requirements

### Requirement: Profiler toolbar
**Reason**: Replaced by "Profiler toolbar with words".
**Migration**: None.

### Requirement: Clear
**Reason**: Merged into "Profiler toolbar with words".
**Migration**: None.
