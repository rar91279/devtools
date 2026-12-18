## ADDED Requirements

### Requirement: Hiding the tab cancels a scheduled tree read
When the Components tab or the panel is hidden while a tree read is scheduled, the tab SHALL cancel that read and mark the tree out of date, so it is read once when shown again. A navigation retry after a page load keeps running.

#### Scenario: Reload scheduled before hiding [unit]
- **WHEN** a `tree-changed` push arrives and the user shows another tab within 100 ms
- **THEN** no tree read happens while the other tab is shown and exactly one happens when Components is shown again

### Requirement: Quick hide and show keeps the row
A component hidden and shown again by a template controller SHALL have its row in the tree after the show, however close together the two changes are.

#### Scenario: Quick hide and show [e2e]
- **WHEN** the selected `toggled-panel` is hidden and shown again on both fixtures
- **THEN** its row is in the tree and selected within 5 s in 10 of 10 runs
