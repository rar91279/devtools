## MODIFIED Requirements

### Requirement: Exclude from Event detail
The Details section SHALL offer "Exclude this event" (title "Stop recording <title> (<type>)"), which adds an event rule for the row's layer and title, and, when the row names a component, "Exclude <name>", which adds a component rule. Each SHALL announce "<name> rows will not be recorded". The rules SHALL be saved and apply to new rows at once, with or without the panel open, and after a reload. A loaded Timeline file SHALL NOT be filtered.

#### Scenario: Exclude an event [unit]
- **WHEN** the user selects an `input` row and clicks "Exclude this event"
- **THEN** the rule `{ on: 'event', layer: 'events', title: 'input' }` is saved and the announcement reads "input rows will not be recorded"

#### Scenario: New rows excluded [e2e]
- **WHEN** the user excludes the `click` event on the Aurelia 2 and the Aurelia 1 fixture and clicks the counter again
- **THEN** no new `click` row appears and the rows from before stay

#### Scenario: Title of the button [unit]
- **WHEN** a `click` row of the DOM events is selected
- **THEN** the title of "Exclude this event" is "Stop recording click (DOM event)"

### Requirement: Layer chips filter capture and view
Toggling a layer chip SHALL send `configureTimeline` with the new `layers` and hide existing rows of that layer. Chip state SHALL persist in settings storage, with all layers on by default.

#### Scenario: Turn a layer off
- **GIVEN** rows of layers events and event-bus are shown
- **WHEN** the Messages chip is toggled off
- **THEN** `configureTimeline` is called without `event-bus`, the event-bus rows are hidden, and the chip has `aria-pressed="false"`

#### Scenario: All layers off
- **WHEN** all shown chips are off (five, or six while the Plugins chip is shown)
- **THEN** the list shows "All types are off." with a "Show all" button that turns all of them back on
