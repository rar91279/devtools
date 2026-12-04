## ADDED Requirements

### Requirement: Large trees render a window of rows
When a `<tree-view>` has more than 300 visible rows, it SHALL render only the rows inside its scroll viewport plus 20 rows above and below, and two `aria-hidden` spacer elements whose heights keep the full scroll height. With 300 visible rows or fewer it SHALL render every visible row and no spacers. Rows hidden by the filter SHALL NOT be rendered in either mode once the tree is virtual.

#### Scenario: Large tree keeps the DOM small
- **WHEN** the v2 fixture is opened with `?many=1000` and the Components tab shows the tree
- **THEN** the tree contains at most 120 `role=treeitem` elements
- **AND** the scroll height equals the visible row count times the row height

#### Scenario: Small tree is unchanged [unit]
- **WHEN** the tree has 300 visible rows
- **THEN** 300 rows are rendered and there is no `.tree-spacer`

#### Scenario: Scrolling does not rebuild the rows [unit]
- **WHEN** a 2,000-row tree is scrolled ten times
- **THEN** the flat row list is not rebuilt and the rendered rows follow the scroll position

### Requirement: Off-screen rows are reachable
Selecting, revealing, Find component stepping, picker hover and keyboard moves SHALL scroll an off-screen row into view before focusing or highlighting it, through `TreeView.scrollToRow(id)`.

#### Scenario: End reaches the last row
- **WHEN** focus is on the first row of the `?many=1000` tree and the user presses End
- **THEN** the last row is rendered, focused and has `tabindex="0"`

#### Scenario: Find component steps to a far match
- **WHEN** the user types `many-item-999` in Find component and presses Enter
- **THEN** that row is rendered, scrolled into view and selected

#### Scenario: Selection from the page scrolls the tree
- **WHEN** the user picks the last `many-item` on the page with the picker
- **THEN** its row is rendered in view and selected

### Requirement: One tab stop in a virtual tree
A virtual tree SHALL keep exactly one tabbable element. When the tabbable row is outside the rendered window, the tree body SHALL be tabbable and SHALL move focus to that row, scrolled into view, when it receives focus.

#### Scenario: Tab returns to the selected far row
- **WHEN** the selected row is far below the viewport, the user scrolls to the top with the mouse and tabs into the tree
- **THEN** the selected row is scrolled into view and focused

### Requirement: Tree settings and virtualisation combine
Rows removed by the "Components tree" settings and by the filter SHALL reduce the row count used for the 300-row threshold and the window, and switching between plain and virtual mode SHALL keep the focused row and clamp the scroll position.

#### Scenario: Hiding template controllers in a large tree
- **WHEN** "Hide template controllers" is on with `?many=1000`
- **THEN** no `if` row is rendered, `many-item` rows sit one level higher, and End still reaches the last row
