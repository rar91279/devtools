## ADDED Requirements

### Requirement: Way from a message row to Messaging
The action of a message row that opens Messaging SHALL read "Show in Messaging".

#### Scenario: Message row [unit]
- **WHEN** a message row is selected in the Timeline
- **THEN** its detail has the action "Show in Messaging"

## MODIFIED Requirements

### Requirement: Timeline toolbar
The Timeline toolbar SHALL have, in this order, Record (`aria-pressed`, named "Start recording" or "Stop recording", text "Record" or "Stop", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" named "Clear timeline" (Ctrl+L), "More actions" with Save and Load, then a `toolbar` "Layers" of `layer-chip` chips Events, Messages, Navigation, Errors and Warnings, without check glyphs, with their row count above 0 and dimmed at 0. "Filter events" SHALL be the search row above the list.

#### Scenario: Record label follows the state [unit]
- **WHEN** the user activates Record
- **THEN** the button reads "Stop", has `aria-pressed="true"`, and reads "Record" again after a second activation

#### Scenario: Chip on and off [unit]
- **WHEN** the Messages chip is turned off
- **THEN** it has `aria-pressed="false"`, no "✓", and `configureTimeline` is called without `event-bus`
