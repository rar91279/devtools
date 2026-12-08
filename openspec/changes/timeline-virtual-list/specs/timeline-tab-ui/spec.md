## ADDED Requirements

### Requirement: Long Timeline renders a window of rows
When the Timeline list has more than 300 visible rows, it SHALL render only the rows inside its scroll viewport plus 20 rows above and below, over one `aria-hidden` spacer that keeps the full scroll height. With 300 visible rows or fewer it SHALL render every visible row.

#### Scenario: Many rows keep the DOM small [e2e]
- **WHEN** 3000 rows are recorded and the Timeline is shown
- **THEN** fewer than 100 `.timeline-row` elements are in the page

### Requirement: Off-screen Timeline rows are reachable
Keyboard moves, selection from another tab, the tab stop and "Show N new" SHALL scroll their row into view before focusing it. Each rendered option SHALL have `aria-setsize` (the visible row count) and `aria-posinset` (its position).

#### Scenario: Arrow past the window [unit]
- **GIVEN** 5000 rows with the last rendered row selected
- **WHEN** the user presses Down
- **THEN** the list scrolls, the next row is rendered, selected and focused

#### Scenario: Position for screen readers [unit]
- **WHEN** the list is scrolled to row 1200 of 5000
- **THEN** that option has `aria-posinset` 1200 and `aria-setsize` 5000
