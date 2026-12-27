## MODIFIED Requirements

### Requirement: Published from
The message detail SHALL show a section "Published from" after "Payload", listing the stack's frames, each with a Sources link and an Editor icon (`nav-action`), first app frame first. Without a stack and a cause the section SHALL stay collapsed with one header line from the helper Store "Dispatched from without a stack" uses: "Published from the Messaging tab", "Published from an AI agent", "Origin not recorded" while the setting is on, or only "Record where they come from" while it is off.

#### Scenario: Published from the counter [e2e]
- **WHEN** the setting is on, Messaging records and the user clicks + on Main Counter
- **THEN** the `counter:changed` message's "Published from" lists a `counter.ts` frame

#### Scenario: Own publish [unit]
- **WHEN** a message with `origin: 'messaging-tab'` is selected
- **THEN** the section header reads "Published from the Messaging tab"

#### Scenario: Not recorded [unit]
- **WHEN** a message without a stack is selected while the setting is off
- **THEN** the section shows only the button "Record where they come from"

### Requirement: Message causes
While the Timeline records, a Messaging log entry SHALL carry the Timeline cause held when the message is published (`cause: { rowId, label, parent? }`), never its own publish row. The section "Published from" of the message detail SHALL then end with "Caused by <label>" (with " ← <parent label>" when it has a parent) as a link that shows the causing row in the Timeline tab; with no cause the line SHALL be absent. Aurelia 1 and Aurelia 2.

#### Scenario: Publish keeps the click [unit]
- **WHEN** a recorded click on `button.save` publishes `users:added`
- **THEN** the log entry's cause is `{ rowId: <click row id>, label: 'click button.save' }`

#### Scenario: Link to the Timeline [unit]
- **WHEN** the selected message has the cause `{ rowId: 'tl-4', label: 'click button.save' }` and the user activates "Caused by click button.save"
- **THEN** the shell's `showTimelineRow` is called with `'tl-4'` and the message's time

#### Scenario: No cause [unit]
- **WHEN** the selected message has no cause
- **THEN** the detail has no "Caused by" line

#### Scenario: Caused by in Chrome [e2e]
- **WHEN** the Timeline records and the user clicks a publishing button, on the Aurelia 2 and the Aurelia 1 fixture, and selects the message in Messaging
- **THEN** "Caused by click …" shows and activating it shows the Timeline tab with the click row selected

### Requirement: Messaging detail toolbar
The message and subscriber details SHALL each start with the shared head (see `devtools-panel` "One detail head") and show Payload, Published from and Received by as collapsible `.section` blocks like the Inspector's, without `h3` titles in them.

#### Scenario: Sections [unit]
- **WHEN** a message with a payload is selected
- **THEN** the detail has one shared head and a `.section` whose header reads "Payload"

### Requirement: Detail actions on the right
The buttons in the head of the Messaging and Router details SHALL stand at the right edge while they fit beside the name and summary.

#### Scenario: Message type selected [e2e]
- **WHEN** a message type is selected in a wide panel
- **THEN** its buttons end at the right edge of the header
