## ADDED Requirements

### Requirement: Names stay readable in a scrolled Waterfall
The name column of the Waterfall SHALL cover the bars below it in every state of a row: normal, hovered, selected and with forced colours, where the frame of the selected row SHALL have four sides.

#### Scenario: Selected and scrolled [e2e]
- **WHEN** the Waterfall is zoomed, scrolled sideways and a row is selected
- **THEN** the background of its name is opaque
