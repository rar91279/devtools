## ADDED Requirements

### Requirement: Long action log renders the rows in view
When the Store action log has more than 300 rows, it SHALL render only the rows inside its scroll viewport plus 20 rows above and below, between `aria-hidden` spacers that keep the full scroll height. With 300 rows or fewer it SHALL render every row. Keyboard moves, selection, Jump to state and Show in Store SHALL reach rows outside the rendered window by scrolling them into it first; rows arriving above the view SHALL keep the rows in view in place.

#### Scenario: 5000 actions [unit]
- **WHEN** the log holds 5000 records in a 400 px viewport
- **THEN** at most `400 / row + 40` option rows are rendered and the scroll height covers 5000 rows

#### Scenario: Short log [unit]
- **WHEN** the log holds 299 records
- **THEN** all 299 are rendered

#### Scenario: End and Jump reach unrendered rows [unit]
- **WHEN** End is pressed, or record 4000 is selected through Jump to state, with 5000 records
- **THEN** the target row is rendered, has `aria-selected="true"` and has focus

#### Scenario: Full log in DevTools [e2e]
- **WHEN** 5000 Store actions are recorded with the Timeline buffer at 5000 and Show in Store is used from a Timeline row
- **THEN** the Store log selects that action's row, and End and Home move to the newest and oldest rows
