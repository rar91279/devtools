## ADDED Requirements

### Requirement: Names of DOM event rows
A DOM event row SHALL read "<event> → <handler>" with a named handler, else "<event> <target>", else the event type, in the list, the accessible name and the detail header. The stored title SHALL stay the event type, which exclude rules, saved files and copied rows use. The details SHALL have no Handler line when the name holds the handler.

#### Scenario: Named handler [unit]
- **WHEN** a row has the title `click` and the handler `addFromCode()`
- **THEN** it reads "click → addFromCode()" and its details have no Handler line

#### Scenario: No named handler [unit]
- **WHEN** a row has the title `click`, no handler and the target `button.store-code-btn`
- **THEN** it reads "click button.store-code-btn"

#### Scenario: Exclude rule [unit]
- **WHEN** the user stops recording `click` from the details of such a row
- **THEN** the rule holds the stored title `click`

## MODIFIED Requirements

### Requirement: Row type words
Each row SHALL show its type in a "Type" column as DOM event, Message, Navigation, Error or Warning, matching the chip names. A DOM event row whose handler threw SHALL read its name followed by ": handler threw", such as "click → fail(): handler threw".

#### Scenario: Message row [unit]
- **WHEN** an event-bus row is listed
- **THEN** its type reads "Message"

### Requirement: Text filter
The filter SHALL hide the rows whose shown name, title, component name, handler, target and channel do not contain the text (case-insensitive), after a 150 ms debounce. With the `.*` toggle on (see ui-theme "Filter regular expression toggle") the text SHALL be matched as a regular expression instead. It SHALL NOT affect capture.

#### Scenario: Filter hides non-matching rows
- **GIVEN** rows titled `click` and `counter:changed`
- **WHEN** "chang" is typed and 150 ms pass
- **THEN** only the `counter:changed` row is visible, the count shows `1/<buffer>`, and no `configureTimeline` call is made

#### Scenario: Nothing matches
- **WHEN** the filter matches no row
- **THEN** the list shows `No events match "<text>" in the selected layers.` with a "Clear filter" button

#### Scenario: Handler [unit]
- **WHEN** the filter is "addfrom" and one click row has the handler `addFromCode()`
- **THEN** only that row is visible
