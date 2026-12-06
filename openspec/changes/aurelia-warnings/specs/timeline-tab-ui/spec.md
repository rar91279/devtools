## ADDED Requirements

### Requirement: Warnings chip and detail
The Layers toolbar SHALL show a chip "Warnings" (tag "Warning", title "Show or hide Aurelia warnings printed by development builds") after Errors. Warning rows SHALL use the `--warn` token for their left border, and a row with a count above 1 SHALL end with " (<n>×)". Selecting one SHALL show the message, "Printed once" or "Printed <n> times", "Open in Sources" for its site and the stack list.

#### Scenario: Row and detail [unit]
- **GIVEN** a warnings row "Fixture warning: check" with `count: 2`
- **WHEN** it is selected
- **THEN** the row title ends with " (2×)" and the detail says "Printed 2 times"

#### Scenario: Warn twice in Chrome [e2e]
- **WHEN** the user presses the Aurelia 2 fixture's "Warn twice" button
- **THEN** the Warnings layer lists one row ending in "(2×)"

## MODIFIED Requirements

### Requirement: Aurelia 1 chips
On Aurelia 1 the Events chip SHALL not be rendered and no version note SHALL be shown.

#### Scenario: v1 chips [e2e]
- **WHEN** the Timeline opens on the v1 fixture
- **THEN** the Layers toolbar has the chips Messages, Navigation, Errors and Warnings only

### Requirement: Layer chips filter capture and view
Toggling a layer chip SHALL send `configureTimeline` with the new `layers` and hide existing rows of that layer. Chip state SHALL persist in settings storage, with all layers on by default.

#### Scenario: Turn a layer off
- **GIVEN** rows of layers events and event-bus are shown
- **WHEN** the Messages chip is toggled off
- **THEN** `configureTimeline` is called without `event-bus`, the event-bus rows are hidden, and the chip has `aria-pressed="false"`

#### Scenario: All layers off
- **WHEN** all five chips are off
- **THEN** the list shows "All layers are off." with a "Show all" button that turns all five back on
