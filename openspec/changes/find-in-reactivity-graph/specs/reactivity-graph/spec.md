## ADDED Requirements

### Requirement: Find in graph
The graph SHALL have a search row "Find in graph" under its bar: always when it has more than 20 boxes to search, otherwise once Ctrl+F, Cmd+F or / is pressed. These keys SHALL NOT reach the tab behind it. Typing SHALL mark every drawn box whose name or binding text holds the text, ignoring case, without moving or hiding a box. Values and "and n more" SHALL NOT be searched.

#### Scenario: More than 20 boxes [unit]
- **WHEN** the graph draws 21 boxes
- **THEN** the row is shown; with 20 it is not, until Ctrl+F

#### Scenario: Marks [unit]
- **WHEN** the user types "cust" and six boxes hold it
- **THEN** six boxes are marked, none has moved and the count reads "6 matches"

#### Scenario: Value [unit]
- **WHEN** the text is only in the value of a box, hidden or not
- **THEN** the count reads "No matches"

#### Scenario: Key in Chrome [e2e]
- **WHEN** the graph of `order-form` is open and the user presses Ctrl+F on both fixtures
- **THEN** "Find in graph" has the focus and the search of the tab is unchanged

### Requirement: Steps of Find in graph
Enter and Shift+Enter SHALL select the next and the previous match in the order of the boxes, wrapping, and bring it into view at the same zoom; the count SHALL read "1 of 2" and the focus SHALL stay in the field. A step SHALL NOT open the details; open details SHALL follow. A marked box SHALL never be dimmed and its mark SHALL NOT be the accent colour.

#### Scenario: Colour of a mark [unit]
- **WHEN** a box is marked, in the light and the dark theme
- **THEN** its texts have at least 4.5:1 and its dot and the border of a selected box at least 3:1 on the mark

#### Scenario: Mark in forced colours [e2e]
- **WHEN** forced colours are on
- **THEN** a marked box has the system colour `Mark` and another box has not

#### Scenario: Wrap [unit]
- **WHEN** two boxes match and Enter is pressed three times
- **THEN** the count reads "1 of 2", "2 of 2", "1 of 2"

#### Scenario: Dimmed chain [unit]
- **WHEN** a step lights the chain of one match
- **THEN** the other match keeps its mark and is not dimmed

### Requirement: Find in a graph too large to draw
Above 300 boxes, where nothing is drawn, the search SHALL cover all boxes, and Enter SHALL open a chain that holds the match, also one that is cut. Further steps SHALL go on through all matches, from chain to chain, until the user picks a chain; then only that chain is searched.

#### Scenario: Match in 400 boxes [unit]
- **WHEN** the text matches one box of 400 and the user presses Enter
- **THEN** a chain with that box is drawn and the box is selected

#### Scenario: Matches in two chains [unit]
- **WHEN** four boxes match in two chains and the user presses Enter four times
- **THEN** the count goes from "1 of 4" to "4 of 4" and both chains were shown

### Requirement: Find survives a refresh
When values or boxes change, the text, the marks, the current match and the position SHALL stay. When the current match is gone, the count SHALL read "<n> matches".

#### Scenario: Current match removed [unit]
- **WHEN** the second of three matches is removed by a refresh
- **THEN** two boxes are marked and the count reads "2 matches"

## MODIFIED Requirements

### Requirement: Closing the graph
The graph SHALL cover the whole panel. Escape in the graph and Close SHALL close it; Escape in "Find in graph" SHALL first clear the text, then go back to the graph. Closing SHALL return focus to the control that opened it, or to the Reactivity header when that control is gone.

#### Scenario: Focus returns [e2e]
- **WHEN** the user opens the graph from the `value` row and presses Escape
- **THEN** the graph closes and "Show graph of value" has the focus

#### Scenario: Escape three times [unit]
- **WHEN** the search has a text and the user presses Escape three times
- **THEN** the text is cleared, the graph has the focus, the graph is closed
