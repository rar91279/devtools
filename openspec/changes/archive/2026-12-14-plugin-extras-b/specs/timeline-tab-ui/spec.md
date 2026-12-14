## ADDED Requirements

### Requirement: Plugins chip
The Layers toolbar SHALL show a sixth chip "Plugins" (hint "Rows added by Aurelia plugins", key 6) only when a registered plugin has `timeline` (`getPlugins()` lists `hasTimeline`). It SHALL be on by default and persist like the other chips; while it is shown, "All layers are off." needs all six chips off and Show all turns all six on. Plugin rows SHALL show the plugin label as their tag.

#### Scenario: No timeline plugin [unit]
- **WHEN** no plugin has `timeline`
- **THEN** the toolbar has the five chips Events, Messages, Navigation, Errors and Warnings

#### Scenario: Plugin rows on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user records and presses Add item in the Plugins tab
- **THEN** the Timeline shows the Plugins chip and a row "Item added" tagged "V1 Cart"

#### Scenario: Plugin rows on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user records, presses Add item, then turns the Plugins chip off and presses Add item again
- **THEN** one row "Item added" tagged "Cart" is shown and the second press adds none

## MODIFIED Requirements

### Requirement: Layer chips filter capture and view
Toggling a layer chip SHALL send `configureTimeline` with the new `layers` and hide existing rows of that layer. Chip state SHALL persist in settings storage, with all layers on by default.

#### Scenario: Turn a layer off
- **GIVEN** rows of layers events and event-bus are shown
- **WHEN** the Messages chip is toggled off
- **THEN** `configureTimeline` is called without `event-bus`, the event-bus rows are hidden, and the chip has `aria-pressed="false"`

#### Scenario: All layers off
- **WHEN** all shown chips are off (five, or six while the Plugins chip is shown)
- **THEN** the list shows "All layers are off." with a "Show all" button that turns all of them back on
