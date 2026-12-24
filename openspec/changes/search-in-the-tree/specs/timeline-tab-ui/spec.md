## MODIFIED Requirements
### Requirement: Timeline toolbar
The Timeline toolbar SHALL have, in this order, Record (`aria-pressed`, named "Start recording" or "Stop recording", text "Record" or "Stop", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" named "Clear timeline" (Ctrl+L), Save and Load, then a `toolbar` "Layers" of `layer-chip` chips Events, Messages, Navigation, Errors and Warnings, without check glyphs, with their row count above 0 and dimmed at 0. "Filter events" SHALL be the search row above the list.

#### Scenario: Record label follows the state [unit]
- **WHEN** the user activates Record
- **THEN** the button reads "Stop", has `aria-pressed="true"`, and reads "Record" again after a second activation

#### Scenario: Chip on and off [unit]
- **WHEN** the Messages chip is turned off
- **THEN** it has `aria-pressed="false"`, no "✓", and `configureTimeline` is called without `event-bus`

### Requirement: Timeline counts in the status bar
The status bar SHALL show "N events" for the kept rows and, while chips or the filter hide rows, "N shown"; the filter's count SHALL stand in its search row.

#### Scenario: Filtered [unit]
- **WHEN** 40 events are kept and the filter `click` matches 6
- **THEN** the count in the search row reads "6 matches" and the status bar "40 events" and "6 shown"
