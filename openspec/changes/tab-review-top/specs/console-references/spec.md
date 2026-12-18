## MODIFIED Requirements

### Requirement: Console line
In the Elements and Sources panes the inspector header SHALL show "In the Console: $auN" (title "Type $auN in the Console to use this component") for the inspected component's slot. In the panel tree, the selected row and a hovered or focused row SHALL show that row's own slot as "$auN". Rows without a slot and slots the page owns SHALL show nothing; with nothing selected there is no line. The panel inspector header SHALL NOT show the line, because the selected tree row shows the slot.

#### Scenario: Selected row and header [unit]
- **WHEN** the user selects `counter` in the panel tree
- **THEN** its row shows "$au0" and the panel inspector header has no "In the Console" line
