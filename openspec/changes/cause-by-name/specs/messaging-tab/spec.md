## MODIFIED Requirements

### Requirement: Message causes
A log entry SHALL carry the cause held then, with `rowId` only when the Timeline recorded it, never its own publish. "Published from" SHALL end with "<event> → <component>.<method>()", or "<event> → dispatch <action> in <component>" for a dispatch in a template, else with "Caused by <label>"; then " ← <parent label>", if any. The event or label SHALL link to its Timeline row, if any. With no cause the line SHALL be absent.

#### Scenario: Publish keeps the click [unit]
- **WHEN** a recorded click on `button.save` publishes `users:added`
- **THEN** the log entry's cause has the click row's id, the label 'click button.save', the event with its handler and the component

#### Scenario: A message before it is no cause [unit]
- **WHEN** a timer publishes `a` and then `b`
- **THEN** `b` has no cause; a message published by a subscriber of `a` has "publish a"

#### Scenario: Two messages after an await in a handler [unit]
- **WHEN** a click handler goes on in the same task after an `await` and publishes `a` and then `b`
- **THEN** both have the click as cause

#### Scenario: Component of an iframe [unit]
- **WHEN** the panel reads an iframe and the user activates the component's name or a subscriber's
- **THEN** the component of that iframe is selected, not one of the top page with the same id

#### Scenario: Publish without a recording [unit]
- **WHEN** nothing records and a click runs `increment()` of `counter`, which publishes
- **THEN** the section ends with "click → counter.increment()", with `counter` as a link, Sources and Editor

#### Scenario: Link to the Timeline [unit]
- **WHEN** the selected message has the cause `{ rowId: 'tl-4', label: 'click button.save' }` and the user activates "Caused by click button.save"
- **THEN** the shell's `showTimelineRow` is called with `'tl-4'` and the message's time

#### Scenario: No cause [unit]
- **WHEN** the selected message has no cause
- **THEN** the detail has no "Caused by" line

#### Scenario: Caused by in Chrome [e2e]
- **WHEN** the Timeline records and the user clicks a publishing button, on the Aurelia 2 and the Aurelia 1 fixture, and selects the message in Messaging
- **THEN** the line names the click with its component, and its first link shows the Timeline tab with the click row selected
