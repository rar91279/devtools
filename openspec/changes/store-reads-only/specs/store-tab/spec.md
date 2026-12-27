## MODIFIED Requirements

### Requirement: Keyboard
The action log SHALL be a single tab stop with roving tabindex. Down SHALL move to the next older row and Up to the next newer one, Home SHALL select the newest row and End row 0, PageUp/PageDown SHALL move by one visible page, and Enter SHALL move the focus to the state of the selected row. No key of the log SHALL change the page. Shortcuts of the log SHALL apply only while focus is inside the Store tab; Ctrl+L follows "One Clear shortcut".

#### Scenario: Arrow navigation
- **WHEN** the newest row (index 2) is focused and the user presses Down then End
- **THEN** row 1 and then row 0 become selected, and exactly one `option` has `tabindex="0"`

#### Scenario: Shortcut scope
- **WHEN** another tab is shown and the user presses Ctrl+L
- **THEN** the action log is not cleared

### Requirement: Jump to state
"Jump to state" SHALL call `storeJumpTo(store, index)` for the selected row. It SHALL be offered only as a button in the state pane header when the selected row is not current. No confirmation SHALL be asked. On success the current marker SHALL move and the live region SHALL announce "Page state set to #N <label>".

#### Scenario: Jump from the button
- **WHEN** row 1 is selected while row 2 is current and the user activates "Jump to state"
- **THEN** the host receives `storeJumpTo('default', 1)`, row 1 becomes current and the live region announces "Page state set to #1 <label>"

#### Scenario: Jump with the keyboard
- **WHEN** row 1 has focus and the user presses Enter, or double-clicks it
- **THEN** row 1 is selected, the host receives no `storeJumpTo` and the page keeps its state

#### Scenario: Button hidden on the current row
- **WHEN** the selected row is current
- **THEN** no "Jump to state" button is shown

#### Scenario: End to end on the fixture
- **WHEN** the production fixture dispatched two actions and the tab jumps to row 1
- **THEN** the fixture DOM shows the state after the first action

### Requirement: Show an action in the Timeline
The selected action SHALL have a button "Show in Timeline" (`aria-label` "Show <action> in Timeline") that opens the Timeline tab at the moment of that action (`showMoment(t)`). Its title SHALL be "Show the event nearest to this action". For the `@init` row, and when the Timeline has no row within a second of the action, the button SHALL not be rendered. Aurelia 1 (aurelia-store) and Aurelia 2 (@aurelia/state) alike.

#### Scenario: Action shown in the Timeline [e2e]
- **WHEN** the Timeline is recording, the user clicks the fixture's increment button, then selects the new action in the Store and activates "Show in Timeline"
- **THEN** the Timeline tab is active and its selected row is the click event or the row nearest to it in time

#### Scenario: Initial state [unit]
- **WHEN** the `@init` row is selected
- **THEN** there is no "Show in Timeline" button

#### Scenario: Nothing recorded [unit]
- **WHEN** the Timeline has no rows
- **THEN** there is no "Show in Timeline" button

### Requirement: Dispatched by framework code
When the stack of an action has no app frame, all its frames SHALL fold behind one button that reads "a template binding or other framework code"; expanding it SHALL list the frames. When no cause is known and the Timeline does not record, the text SHALL be followed by "Record the Timeline and repeat to see the event.", in which "Record the Timeline" is a link that starts the recording and leaves the tab shown. Other tabs keep "N framework frames".

#### Scenario: Dispatch from a template [unit]
- **WHEN** a stack has two framework frames and no app frame
- **THEN** the button has that text, the sentence with the link stands behind it, and expanding the button lists the two frames

#### Scenario: Cause known [unit]
- **WHEN** the action has a cause
- **THEN** the sentence is not shown

### Requirement: Long action log renders the rows in view
When the Store action log has more than 300 rows, it SHALL render only the rows inside its scroll viewport plus 20 rows above and below, over an `aria-hidden` spacer that keeps the full scroll height. With 300 rows or fewer it SHALL render every row. Keyboard moves SHALL reach rows outside the rendered window by scrolling them into it first and focus them; rows arriving above the view SHALL keep the rows in view in place.

#### Scenario: 5000 actions [unit]
- **WHEN** the log holds 5000 records in a 400 px viewport
- **THEN** at most `400 / row + 40` option rows are rendered and the scroll height covers 5000 rows

#### Scenario: PageDown steps by the pane [unit]
- **WHEN** PageDown is pressed in a 300 px pane with 5000 records
- **THEN** the row 15 rows further down is selected

#### Scenario: Short log [unit]
- **WHEN** the log holds 299 records
- **THEN** all 299 are rendered

#### Scenario: End and Home reach unrendered rows [unit]
- **WHEN** End is pressed with 5000 records, then Enter, then Home
- **THEN** the oldest row is rendered, has `aria-selected="true"` and has focus, Enter keeps it selected and the page as it is, and Home brings back the newest row with focus

#### Scenario: Full log in DevTools [e2e]
- **WHEN** 5000 Store actions are recorded with the Timeline buffer at 5000, End, Home and the filter are used, and Show in Timeline is used on a row a thousand rows down
- **THEN** End and Home reach the oldest and newest rows, the filter windows its matches, and the Timeline selects the row of that action's moment

## REMOVED Requirements

### Requirement: Jump hint on the row
**Reason**: Enter and double-click no longer change the page (review of 2026-12-27, point 8).
**Migration**: Use the button "Jump to state".
