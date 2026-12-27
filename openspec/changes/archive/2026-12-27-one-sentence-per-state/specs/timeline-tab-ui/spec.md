## MODIFIED Requirements

### Requirement: Text filter
The filter SHALL hide the rows whose shown name, title, component name, handler, target and channel do not contain the text (case-insensitive), after a 150 ms debounce. With the `.*` toggle on (see ui-theme "Filter regular expression toggle") the text SHALL be matched as a regular expression instead. It SHALL NOT affect capture.

#### Scenario: Filter hides non-matching rows
- **GIVEN** rows titled `click` and `counter:changed`
- **WHEN** "chang" is typed and 150 ms pass
- **THEN** only the `counter:changed` row is visible, the count shows `1/<buffer>`, and no `configureTimeline` call is made

#### Scenario: Nothing matches
- **WHEN** the filter matches no row
- **THEN** the list shows `No events in the selected layers match "<text>".` with a "Clear filter" button

#### Scenario: Handler [unit]
- **WHEN** the filter is "addfrom" and one click row has the handler `addFromCode()`
- **THEN** only that row is visible

### Requirement: Event detail
Selecting a row SHALL show the detail region "Details" with one action row (Select in Components, the docs link, Show in Messaging, Router and Profiler, Elements, Sources, Editor, each when it applies, then "More actions" with the Exclude actions), an Event facts list (see "Event facts without repeats") and a Payload section only when there is a payload. There SHALL be no Component section. New rows and filter changes SHALL keep the selection.

#### Scenario: Click row detail
- **WHEN** the `click` row for `counter` is selected
- **THEN** the Event facts show "Target" `button.increment` without quotes and no Type, name or time row, the Payload section lists payload fields, and the action row has "Select in Components"

#### Scenario: Detached component
- **GIVEN** the row's `componentId` no longer resolves in the tree
- **WHEN** the row is selected
- **THEN** "Select in Components" is disabled with the title "This component is no longer on the page."

### Requirement: Copy a row
Ctrl/Cmd+C on a focused row SHALL copy its time, layer, title and component as one tab-separated line and announce "Copied the row".

#### Scenario: Copy a row
- **WHEN** Ctrl+C is pressed on the focused `click` row of `counter`
- **THEN** the clipboard receives `12:01:03.120<TAB>Events<TAB>click<TAB>counter`
