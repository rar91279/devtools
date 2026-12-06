## MODIFIED Requirements

### Requirement: Timeline toolbar
The Timeline toolbar SHALL have a Record toggle (`aria-pressed`, named "Start recording" or "Stop recording", visible text "Record" or "Stop"), "Reload and record", a "Clear" button named "Clear timeline", the "Filter events" field and a `toolbar` "Layers" with `aria-pressed` chips Events, Messages, Navigation and Errors. A chip SHALL show "✓" before its label while on and an outline while off, and its row count when above 0. There SHALL be no `shown/buffer` count.

#### Scenario: Record label follows the state [unit]
- **WHEN** the user activates Record
- **THEN** the button reads "Stop", has `aria-pressed="true"`, and reads "Record" again after a second activation

#### Scenario: Chip on and off [unit]
- **WHEN** the Messages chip is turned off
- **THEN** it has `aria-pressed="false"`, no "✓", and `configureTimeline` is called without `event-bus`

### Requirement: Row type words
Each row SHALL show its type in a "Type" column as Event, Message, Navigation or Error, matching the chip names. A DOM event row whose handler threw SHALL read "<event>: handler threw".

#### Scenario: Message row [unit]
- **WHEN** an event-bus row is listed
- **THEN** its type reads "Message"

### Requirement: Timeline empty text
With no rows, the Timeline SHALL say "Press Record, use the app, then press Stop. Events, messages and navigations show up here.", and on Aurelia 1 "Press Record, use the app, then press Stop. Messages, navigations and errors show up here.".

#### Scenario: v2 empty [unit]
- **WHEN** the Timeline opens without rows on Aurelia 2
- **THEN** the first sentence is shown

### Requirement: Aurelia 1 chips
On Aurelia 1 the Events chip SHALL not be rendered and no version note SHALL be shown.

#### Scenario: v1 chips [e2e]
- **WHEN** the Timeline opens on the v1 fixture
- **THEN** the Layers toolbar has the chips Messages, Navigation and Errors only

### Requirement: Hook config synced on show
When the tab is first shown, the UI SHALL send `configureTimeline({ layers, bufferSize })` from the persisted settings, without `recording` and before `getTimeline`, so the hook (and the store log that reads its `bufferSize`) uses the persisted size before Record is pressed. Each time the tab is shown, the UI SHALL adopt `config.recording` and `config.layers` from the `getTimeline` snapshot.

#### Scenario: Persisted settings pushed on first show
- **GIVEN** settings hold `bufferSize` 1000 and the Messages layer off
- **WHEN** the Timeline tab is first shown
- **THEN** the host receives `configureTimeline({ layers: [events, navigation, errors], bufferSize: 1000 })` with no `recording` key, before `getTimeline`

#### Scenario: Reopen while recording
- **GIVEN** the hook is recording with layers events and navigation
- **WHEN** the panel is reopened and the Timeline tab is shown
- **THEN** `getTimeline` returns `config.recording: true`, Record has `aria-pressed="true"` and is named "Stop recording", and only the Events and Navigation chips are pressed

### Requirement: Keyboard
While focus is inside the Timeline tab, these keys SHALL work:
- Ctrl/Cmd+E toggles recording, Ctrl/Cmd+Shift+E reloads and records, Ctrl/Cmd+L clears (outside text fields) and Ctrl/Cmd+F focuses the filter.
- Up/Down, Home/End and PageUp/PageDown move the selection among the visible rows, with a roving tabindex.
- Enter moves focus to the detail, Alt+Enter goes to the component, and Escape returns from the detail to the row.
- Keys 1–4 toggle the layers while the list has focus.
- Escape in the filter clears it.

#### Scenario: Arrow navigation
- **GIVEN** three visible rows with the first focused
- **WHEN** Down is pressed twice and then Home
- **THEN** the third row is selected after the two Down presses, Home selects the first, and exactly one option has `tabindex="0"`

#### Scenario: Shortcuts scoped to the tab
- **WHEN** Ctrl+E is pressed while focus is in the Components tab
- **THEN** no `configureTimeline` call is made

#### Scenario: Record shortcut wins over the browser while the tab is shown
- **GIVEN** the Timeline tab is shown and focus is outside its root (tab bar or document body)
- **WHEN** Ctrl/Cmd+E or Ctrl+L is pressed
- **THEN** the tab handles it and calls `preventDefault()`, so Chrome does not focus the address bar

## ADDED Requirements

### Requirement: Timeline event list
The list SHALL be a `listbox` named "Timeline events" with one `option` per visible row, oldest first. Each option's accessible name SHALL be `"<HH:MM:SS.mmm>, <chip name>, <title>, <component or ->"`. Each row SHALL show its type word (see "Row type words"). Rows SHALL have no duration column.

#### Scenario: Pushed row appears
- **WHEN** the host delivers a `timeline` HookEvent with `{ layer: 'events', title: 'click', componentName: 'counter' }`
- **THEN** an option named like `"12:01:03.120, Events, click, counter"` with the type text `Event` is appended


### Requirement: Show in Profiler
A selected Timeline row whose time lies inside an activity of the profile shown in the Profiler SHALL offer a text button "Show in Profiler" (`aria-label` "Show <title> in Profiler") that switches to the Profiler, selects that activity and the deepest row whose span contains the time (the navigation row for a navigation row). Other rows SHALL not render the button.

#### Scenario: Inside a profile [unit]
- **GIVEN** the Profiler shows an activity from 1,000 to 1,412 ms with a navigation row
- **WHEN** the Timeline's `navigation-start` row at 1,000 ms is selected
- **THEN** "Show in Profiler" is shown and selects that activity and its navigation row

#### Scenario: Outside [unit]
- **WHEN** a row at 5,000 ms, outside every activity, is selected
- **THEN** there is no "Show in Profiler" button

### Requirement: Stored Lifecycle layer dropped
Layer settings stored before this change that contain `lifecycle` SHALL load without an error, without that layer and with the other layers as stored.

#### Scenario: Old settings [unit]
- **GIVEN** stored layers `['events', 'lifecycle', 'errors']`
- **WHEN** the Timeline loads its settings
- **THEN** the Events and Errors chips are on and there is no Lifecycle chip

## REMOVED Requirements

### Requirement: Event list
**Reason**: Replaced by "Timeline event list" without Lifecycle durations.
**Migration**: Activation durations are in the Profiler.
