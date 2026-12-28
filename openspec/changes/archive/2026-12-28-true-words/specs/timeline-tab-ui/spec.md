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

### Requirement: Timeline toolbar
The Timeline toolbar SHALL have, in this order, Record (`aria-pressed`, named "Start recording" or "Stop recording", text "Record" or "Stop", Ctrl+E), "Reload and record" (Ctrl+Shift+E), "Clear" named "Clear timeline" (Ctrl+L), "More actions" with Save and Load…, then a `toolbar` "Types" of `layer-chip` chips Events, Messages, Navigation, Errors and Warnings, without check glyphs, with their row count above 0 and dimmed at 0. "Filter events" SHALL be the search row above the list.

#### Scenario: Record label follows the state [unit]
- **WHEN** the user activates Record
- **THEN** the button reads "Stop", has `aria-pressed="true"`, and reads "Record" again after a second activation

#### Scenario: Chip on and off [unit]
- **WHEN** the Messages chip is turned off
- **THEN** it has `aria-pressed="false"`, no "✓", and `configureTimeline` is called without `event-bus`

### Requirement: Aurelia 1 Events chip
On Aurelia 1 the Types toolbar SHALL show the same chips as on Aurelia 2, DOM events included, and no version note.

#### Scenario: v1 chips [e2e]
- **WHEN** the Timeline opens on the v1 fixture
- **THEN** the Types toolbar has the chips Events, Messages, Navigation, Errors and Warnings

### Requirement: Text filter
The filter SHALL hide the rows whose shown name, title, component name, handler, target and channel do not contain the text (case-insensitive), after a 150 ms debounce. With the `.*` toggle on (see ui-theme "Filter regular expression toggle") the text SHALL be matched as a regular expression instead. It SHALL NOT affect capture.

#### Scenario: Filter hides non-matching rows
- **GIVEN** rows titled `click` and `counter:changed`
- **WHEN** "chang" is typed and 150 ms pass
- **THEN** only the `counter:changed` row is visible, the count shows `1/<buffer>`, and no `configureTimeline` call is made

#### Scenario: Nothing matches
- **WHEN** the filter matches no row
- **THEN** the list shows `No events of the selected types match "<text>".` with a "Clear filter" button

#### Scenario: Handler [unit]
- **WHEN** the filter is "addfrom" and one click row has the handler `addFromCode()`
- **THEN** only that row is visible

### Requirement: Warnings chip and detail
The Types toolbar SHALL show a chip "Warnings" (tag "Warning", title "Show or hide Aurelia warnings printed by development builds") after Errors. Warning rows SHALL use the `--warn` token for their left border, type and title, as Error rows do with `--danger`, and a row with a count above 1 SHALL end with " (<n> times)", as every merged row does. Selecting one SHALL show "Open in Sources" for its site and the stack list, without the repeats "Warning detail without repeats" removes.

#### Scenario: Row and detail [unit]
- **GIVEN** a warnings row "Fixture warning: check" with `count: 2` and `detail.message` "[DEV:aurelia] Fixture warning: check"
- **WHEN** it is selected
- **THEN** the row title ends with " (2 times)", the Details have no Message fact and there is no "Printed" line

#### Scenario: Warn twice in Chrome [e2e]
- **WHEN** the user presses the Aurelia 2 fixture's "Warn twice" button
- **THEN** the Warnings layer lists one row ending in "(2 times)"

### Requirement: Plugins chip
The Types toolbar SHALL show a sixth chip "Plugins" (hint "Rows added by Aurelia plugins", key 6) only when a registered plugin has `timeline` (`getPlugins()` lists `hasTimeline`) or the page lists the built-in i18n or Validation plugin. It SHALL be on by default and persist like the other chips; while it is shown, "All types are off." needs all six chips off and Show all turns all six on. Plugin rows SHALL show the plugin label as their tag.

#### Scenario: No timeline plugin [unit]
- **WHEN** no plugin has `timeline` and the page has neither the built-in i18n nor the Validation plugin
- **THEN** the toolbar has the five chips Events, Messages, Navigation, Errors and Warnings

#### Scenario: Built-in plugins [unit]
- **WHEN** `getPlugins()` lists only `au:i18n` with `hasTimeline` false
- **THEN** the toolbar shows the Plugins chip

#### Scenario: Plugin rows on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user records and presses Add item in the Plugins tab
- **THEN** the Timeline shows the Plugins chip and a row "Item added" tagged "V1 Cart"

#### Scenario: Plugin rows on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user records, presses Add item, then turns the Plugins chip off and presses Add item again
- **THEN** one row "Item added" tagged "Cart" is shown and the second press adds none
