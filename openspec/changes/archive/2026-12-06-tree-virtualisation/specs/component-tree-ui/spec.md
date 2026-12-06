## ADDED Requirements

### Requirement: Large trees render a window of rows
When a `<tree-view>` has more than 300 visible rows, it SHALL render only the rows inside its scroll viewport plus 20 rows above and below, positioned over one `aria-hidden` spacer element whose height keeps the full scroll height. With 300 visible rows or fewer it SHALL render every visible row and no spacer. Rows hidden by the filter SHALL NOT be rendered once the tree is virtual.

#### Scenario: Large tree keeps the DOM small [e2e]
- **WHEN** the v2 fixture is opened with `?many=1000` and the real DevTools panel shows the Components tree
- **THEN** the tree contains at most 120 `role=treeitem` elements
- **AND** the scroll height equals the visible row count times the row height
- **AND** a refreshed snapshot is painted within 300 ms of arriving

#### Scenario: Small tree is unchanged [unit]
- **WHEN** the tree has 300 visible rows
- **THEN** 300 rows are rendered and there is no `.tree-spacer`

#### Scenario: Scrolling does not rebuild the rows [unit]
- **WHEN** a 2,000-row tree is scrolled ten times
- **THEN** the flat row list is not rebuilt and the rendered rows follow the scroll position

### Requirement: Off-screen rows are reachable
Selecting, revealing, Find component stepping, picker hover and keyboard moves SHALL scroll an off-screen row into view before focusing or highlighting it, through `TreeView.scrollToRow(id)`.

#### Scenario: End reaches the last row [e2e]
- **WHEN** focus is on the first row of the `?many=1000` tree and the user presses End
- **THEN** the last row (`last-item`) is rendered, in view, focused and has `tabindex="0"`

#### Scenario: Find component steps to a far match [e2e]
- **WHEN** the user types `many-item` in Find component (1,001 matches, so the tree stays virtual) and presses Shift+Enter twice
- **THEN** the last `many-item` row is rendered, in view and selected

#### Scenario: Selection from the page scrolls the tree [e2e]
- **WHEN** the user picks `last-item` on the page with the picker while the tree shows its top rows
- **THEN** its row is marked while hovered, then rendered in view and selected

### Requirement: One tab stop in a virtual tree
A virtual tree SHALL keep exactly one tabbable element. When the tabbable row is outside the rendered window, the tree body SHALL be tabbable and SHALL move focus to that row, scrolled into view, when it receives focus.

#### Scenario: Tab returns to the selected far row [e2e]
- **WHEN** the selected row is far below the viewport and the tree is scrolled to the top
- **THEN** the tree body has `tabindex="0"`, no row does, and focusing the body focuses the selected row in view

### Requirement: Tree settings and virtualisation combine
Rows removed by the "Components tree" settings and by the filter SHALL reduce the row count used for the 300-row threshold and the window, and switching between plain and virtual mode SHALL keep the focused row.

#### Scenario: Hiding template controllers in a large tree [e2e]
- **WHEN** "Hide template controllers" is on with `?many=1000`
- **THEN** no `if` or `repeat` row is left, `many-item` rows move up past the hidden `if` and `repeat`, and End still reaches the last row

#### Scenario: Filter switches to plain mode [unit]
- **WHEN** the filter leaves 300 rows or fewer of a 2,000-row tree
- **THEN** the tree renders plainly with no spacer
