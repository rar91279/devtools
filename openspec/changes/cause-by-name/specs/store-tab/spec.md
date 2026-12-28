## MODIFIED Requirements

### Requirement: Action causes
An action of the app SHALL carry the cause held then, with `rowId` only when the Timeline recorded it; the rows of the hook (`@init`, `@edit`, …) none. "Dispatched from" SHALL end with "<event> → <component>.<method>()", or "<event> → dispatch <action> in <component>" for a dispatch in a template, else with "Caused by <label>"; then " ← <parent label>", if any. The event or label SHALL link to its Timeline row, if any. With no cause the line SHALL be absent.

#### Scenario: Dispatch keeps the click [unit]
- **WHEN** a recorded click on `button.add` dispatches `addItem`
- **THEN** the recorded action's cause has the click row's id, the label 'click button.add', the event with its handler and the component

#### Scenario: A message before it is no cause [unit]
- **WHEN** code outside an event publishes `a` and then dispatches in the same task
- **THEN** the action has no cause; one dispatched by a subscriber of `a` has "publish a"

#### Scenario: Component of an iframe [unit]
- **WHEN** the panel reads an iframe and the user activates the component's name
- **THEN** the component of that iframe is selected, not one of the top page with the same id

#### Scenario: Own rows have no cause [unit]
- **WHEN** the user edits a state value while a cause is held
- **THEN** the "@edit" row has no cause

#### Scenario: Link to the Timeline [unit]
- **WHEN** the selected action has the cause `{ rowId: 'tl-7', label: 'click button.add' }` and the user activates "Caused by click button.add"
- **THEN** the shell's `showTimelineRow` is called with `'tl-7'` and the action's time

#### Scenario: Caused by in Chrome [e2e]
- **WHEN** the Timeline records and the user clicks the fixture's store button, on the Aurelia 2 and the Aurelia 1 fixture, and selects the new action in Store
- **THEN** the line names the click with its component, and its first link shows the Timeline tab with the click row selected

### Requirement: Dispatched by framework code
When the stack of an action has no app frame and no event is known, all its frames SHALL fold behind one button that reads "a template binding or other framework code"; expanding it SHALL list the frames. When no cause is known and the Timeline does not record, the text SHALL be followed by "Record the Timeline and repeat to see the event.", in which "Record the Timeline" is a link that starts the recording and leaves the tab shown. Other tabs keep "N framework frames".

#### Scenario: Dispatch from a template [unit]
- **WHEN** a stack has two framework frames and no app frame
- **THEN** the button has that text, the sentence with the link stands behind it, and expanding the button lists the two frames

#### Scenario: Cause known [unit]
- **WHEN** the action has a cause
- **THEN** the sentence is not shown

## ADDED Requirements

### Requirement: The click behind an action without a recording
While the Timeline does not record, an action SHALL carry the event that ran when it was dispatched, and "Dispatched from" SHALL name it in the words of "Action causes". The component SHALL be a link and a method SHALL have Sources and Editor, except after a reload. With an event the sentence about framework code and the one that asks to record SHALL NOT show; frames of Aurelia fold as in other tabs. Messaging SHALL do the same under "Published from". Aurelia 1 and Aurelia 2.

#### Scenario: Dispatch in a template [unit]
- **WHEN** nothing records and a click in `basket` dispatches `removeLine` from its template
- **THEN** the section reads "click → dispatch removeLine in basket" and neither other sentence shows

#### Scenario: No event [unit]
- **WHEN** an action is dispatched from a timer
- **THEN** the section reads as before

#### Scenario: After a reload [unit]
- **WHEN** the action was kept from the page before a reload
- **THEN** the line names the component as text, without links and buttons

#### Scenario: In Chrome [e2e]
- **WHEN** nothing records and the user clicks a button that dispatches or publishes, on both fixtures
- **THEN** Store and Messaging name the click and the component
