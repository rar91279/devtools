## MODIFIED Requirements

### Requirement: Timeline toolbar
The Timeline toolbar SHALL have, in this order, Record (`aria-pressed`, "Record" or "Stop", titled "Start recording" or "Stop recording", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" named "Clear timeline" (Ctrl+L), "More actions" with Save and Load…, then a `toolbar` "Types" of `layer-chip` chips Events, Messages, Navigation, Errors and Warnings, without check glyphs, with their row count above 0 and dimmed at 0. "Filter events" SHALL be the search row above the list.

#### Scenario: Record label follows the state [unit]
- **WHEN** the user activates Record
- **THEN** the button reads "Stop", has `aria-pressed="true"`, and reads "Record" again after a second activation

#### Scenario: Chip on and off [unit]
- **WHEN** the Messages chip is turned off
- **THEN** it has `aria-pressed="false"`, no "✓", and `configureTimeline` is called without `event-bus`

### Requirement: Hook config synced on show
When the tab is first shown, the UI SHALL send `configureTimeline({ layers, bufferSize })` from the persisted settings, without `recording` and before `getTimeline`, so the hook (and the store log that reads its `bufferSize`) uses the persisted size before Record is pressed. Each time the tab is shown, the UI SHALL adopt `config.recording` and `config.layers` from the `getTimeline` snapshot.

#### Scenario: Persisted settings pushed on first show
- **GIVEN** settings hold `bufferSize` 1000 and the Messages layer off
- **WHEN** the Timeline tab is first shown
- **THEN** the host receives `configureTimeline({ layers: [events, navigation, errors], bufferSize: 1000 })` with no `recording` key, before `getTimeline`

#### Scenario: Reopen while recording
- **GIVEN** the hook is recording with layers events and navigation
- **WHEN** the panel is reopened and the Timeline tab is shown
- **THEN** `getTimeline` returns `config.recording: true`, Record has `aria-pressed="true"` and is named "Stop", and only the Events and Navigation chips are pressed
