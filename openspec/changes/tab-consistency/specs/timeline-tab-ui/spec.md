## ADDED Requirements

### Requirement: Timeline counts in the status bar
The status bar SHALL show "N events" for the kept rows and, while chips or the filter hide rows, "N shown"; while the filter has text the match item SHALL come first.

#### Scenario: Filtered [unit]
- **WHEN** 40 events are kept and the filter `click` matches 6
- **THEN** the status bar reads "6 matches", "40 events" and "6 shown"

### Requirement: Blank component cell
A row without a component SHALL leave the Component cell blank, not "-".

#### Scenario: Message row [unit]
- **WHEN** an event bus row has no component
- **THEN** its Component cell's text is empty

## MODIFIED Requirements

### Requirement: Timeline toolbar
The Timeline toolbar SHALL have, in this order, Record (`aria-pressed`, named "Start recording" or "Stop recording", text "Record" or "Stop", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" named "Clear timeline" (Ctrl+L), the "Filter events" field and a `toolbar` "Layers" of `layer-chip` chips Events, Messages, Navigation, Errors and Warnings, without check glyphs, with their row count above 0 and dimmed at 0. There SHALL be no `shown/buffer` count in the toolbar.

#### Scenario: Record label follows the state [unit]
- **WHEN** the user activates Record
- **THEN** the button reads "Stop", has `aria-pressed="true"`, and reads "Record" again after a second activation

#### Scenario: Chip on and off [unit]
- **WHEN** the Messages chip is turned off
- **THEN** it has `aria-pressed="false"`, no "✓", and `configureTimeline` is called without `event-bus`

### Requirement: Event detail
Selecting a row SHALL show the detail region "Event detail" with one action row (Show subscribers, Show in Router, Show in Profiler and "Select in Components" when they apply, then "More actions" with the Exclude actions), an Event facts list (layer, type/title, time and the row's `detail` fields, no empty rows) and a Payload section only when there is a payload. There SHALL be no Component section. The selection SHALL be kept by row id across new rows and filter changes.

#### Scenario: Click row detail
- **WHEN** the `click` row for `counter` is selected
- **THEN** the Event facts show `type` `click` and `target` `button.increment` without quotes, the Payload section lists payload fields, and the action row has "Select in Components"

#### Scenario: Detached component
- **GIVEN** the row's `componentId` no longer resolves in the tree
- **WHEN** the row is selected
- **THEN** "Select in Components" is disabled with the title "<counter> is detached"
