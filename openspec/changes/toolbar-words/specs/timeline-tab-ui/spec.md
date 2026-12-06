## ADDED Requirements

### Requirement: Timeline toolbar
The Timeline toolbar SHALL have a Record toggle (`aria-pressed`, named "Start recording" or "Stop recording", visible text "Record" or "Stop"), "Reload and record", a "Clear" button named "Clear timeline", the "Filter events" field and a `toolbar` "Layers" with `aria-pressed` chips Events, Messages, Lifecycle, Navigation and Errors. A chip SHALL show "✓" before its label while on and an outline while off, and its row count when above 0. There SHALL be no `shown/buffer` count.

#### Scenario: Record label follows the state [unit]
- **WHEN** the user activates Record
- **THEN** the button reads "Stop", has `aria-pressed="true"`, and reads "Record" again after a second activation

#### Scenario: Chip on and off [unit]
- **WHEN** the Messages chip is turned off
- **THEN** it has `aria-pressed="false"`, no "✓", and `configureTimeline` is called without `event-bus`

### Requirement: Row type words
Each row SHALL show its type in a "Type" column as Event, Message, Lifecycle, Navigation or Error, matching the chip names. A DOM event row whose handler threw SHALL read "<event>: handler threw".

#### Scenario: Message row [unit]
- **WHEN** an event-bus row is listed
- **THEN** its type reads "Message"

### Requirement: Timeline empty text
With no rows, the Timeline SHALL say "Press Record, use the app, then press Stop. Events, messages, lifecycle hooks and navigations show up here.", and on Aurelia 1 "Press Record, use the app, then press Stop. Messages, navigations and errors show up here.".

#### Scenario: v2 empty [unit]
- **WHEN** the Timeline opens without rows on Aurelia 2
- **THEN** the first sentence is shown

### Requirement: Aurelia 1 chips
On Aurelia 1 the Events and Lifecycle chips SHALL not be rendered and no version note SHALL be shown.

#### Scenario: v1 chips [e2e]
- **WHEN** the Timeline opens on the v1 fixture
- **THEN** the Layers toolbar has the chips Messages, Navigation and Errors only

### Requirement: Dropped events notice
The settings SHALL keep the buffer size (default 500, 50-5000, step 50) and the UI SHALL keep at most that many rows, dropping the oldest. Only while rows have been dropped, the top of the list SHALL show "Showing the last <B> events. Older ones were dropped." with a "Change limit" button that opens Settings with focus on the buffer field. A dropped selected row SHALL show "This event was dropped from the buffer.".

#### Scenario: Notice after drops [unit]
- **GIVEN** the buffer size is 50
- **WHEN** 60 rows are pushed
- **THEN** 50 rows are shown and the notice reads "Showing the last 50 events. Older ones were dropped."

#### Scenario: No drops [unit]
- **WHEN** fewer rows than the buffer size were pushed
- **THEN** no notice is shown

## REMOVED Requirements

### Requirement: Timeline controls
**Reason**: Replaced by "Timeline toolbar" (Record/Stop text, Messages chip, no count).
**Migration**: None.

### Requirement: Aurelia 1 partial support
**Reason**: Replaced by "Aurelia 1 chips": chips that can never record are hidden.
**Migration**: None.

### Requirement: Buffer setting and dropped banner
**Reason**: Replaced by "Dropped events notice".
**Migration**: The buffer field is in Settings > General (`quiet-shell`).

### Requirement: Dropped banner
**Reason**: Replaced by "Dropped events notice".
**Migration**: None.
