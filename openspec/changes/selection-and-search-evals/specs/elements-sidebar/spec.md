## ADDED Requirements

### Requirement: Search runs once typing pauses
The Elements pane search SHALL search the page once, 150 ms after the last keystroke, and SHALL search Aurelia 1 pages from the same component tree read as Aurelia 2 pages.

#### Scenario: Quick typing [unit]
- **WHEN** the user types `user` with less than 150 ms between keys
- **THEN** exactly one search eval runs, 150 ms after the last key

#### Scenario: Aurelia 1 search [unit]
- **WHEN** the user searches `user` on an Aurelia 1 page
- **THEN** `user-card` is found from the component tree read, without a full extraction

#### Scenario: Closing during the pause [unit]
- **WHEN** the user types, then presses Escape or leaves the box before the pause ends
- **THEN** the drop-down stays closed, and focusing the box again searches the text in it

#### Scenario: Enter during the pause [unit]
- **WHEN** results for `user` are shown and the user types `-c` and presses Enter before the pause ends
- **THEN** `user-c` is searched at once and its first result is selected, not a result for `user`

## MODIFIED Requirements

### Requirement: Find component reads the controller tree on Aurelia 2
On Aurelia 2 the sidebar's "Find component" search SHALL match names from the controller tree (`getComponentTreeV2`, the tree the panel shows), so containerless components and components inside shadow roots are found, highlighted on hover and selectable. Results SHALL show the `containerless` and `shadow` badges as in the panel tree. On Aurelia 1 the search SHALL match names from the version 1 tree `getComponentTreeV2` returns, without a `getComponentTree` extraction.

#### Scenario: Containerless and shadow components are found
- **WHEN** the user types `plain` in the real DevTools Elements pane on the v2 fixture
- **THEN** the drop-down lists `plain-note` with the `containerless` badge, and Enter shows `plain-note` in the inspector
- **AND** typing `shadow-ch` lists `shadow-child` with the `shadow` badge

#### Scenario: Aurelia 1 searches the version 1 tree
- **WHEN** `getComponentTreeV2` returns a version 1 tree
- **THEN** results come from that tree and `getComponentTree` is not called
