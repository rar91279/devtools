## ADDED Requirements

### Requirement: Long message log renders the rows in view
When the Messages log has more than 300 rows, it SHALL render only the rows inside its scroll viewport plus 20 rows above and below, over an `aria-hidden` spacer that keeps the full scroll height. With 300 rows or fewer it SHALL render every row. Keyboard moves (arrows, Home, End) and selecting a message by its sequence number SHALL reach rows outside the rendered window by scrolling them into it first; messages arriving above the view SHALL keep the rows in view in place.

#### Scenario: 500 messages [unit]
- **WHEN** the log holds 500 messages in a 400 px viewport
- **THEN** at most `400 / row + 40` option rows are rendered

#### Scenario: Select an unrendered message [unit]
- **WHEN** a message outside the rendered window is selected by its sequence number
- **THEN** its row is rendered, selected and focused

#### Scenario: Full log in DevTools [e2e]
- **WHEN** 500 messages are published on the v2 fixture and End, Home and the filter are used
- **THEN** the newest and oldest rows are reached and the filter shows its matches
