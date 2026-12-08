## ADDED Requirements

### Requirement: Hidden Timeline keeps rows without scrolling
While the Timeline is not the shown tab, or the panel is hidden, rows that arrive SHALL be kept in the buffer and the selection SHALL stay on its row, but the list SHALL NOT scroll and the "Show N new" count SHALL NOT change. When shown again, a list that was at the top SHALL show the newest row; a list that was scrolled down SHALL keep its place and show "Show N new" for the rows that arrived.

#### Scenario: Rows while hidden [unit]
- **GIVEN** the list is at the top and Components is shown
- **WHEN** 5 rows arrive and the user shows Timeline
- **THEN** the 5 rows are in the list, no scroll happened while hidden, and the newest row is on top
