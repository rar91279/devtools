## ADDED Requirements

### Requirement: Message causes
While the Timeline records, a Messaging log entry SHALL carry the Timeline cause held when the message is published (`cause: { rowId, label, parent? }`), never its own publish row. The message detail SHALL then show "Caused by <label>" (with " ← <parent label>" when it has a parent) as a link that shows the causing row in the Timeline tab; with no cause the line SHALL be absent. Aurelia 1 and Aurelia 2.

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
