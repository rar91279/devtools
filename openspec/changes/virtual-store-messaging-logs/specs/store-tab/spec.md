## ADDED Requirements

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
- **THEN** the oldest row is rendered, has `aria-selected="true"` and has focus, Enter jumps to its state, and Home brings back the newest row with focus

#### Scenario: Full log in DevTools [e2e]
- **WHEN** 5000 Store actions are recorded with the Timeline buffer at 5000, End, Home and the filter are used, and Show in Timeline is used on a row a thousand rows down
- **THEN** End and Home reach the oldest and newest rows, the filter windows its matches, and the Timeline selects the row of that action's moment
