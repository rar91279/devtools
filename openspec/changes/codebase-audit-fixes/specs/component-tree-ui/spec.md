## MODIFIED Requirements

### Requirement: Tree follows page changes without manual refresh
On a `tree-changed` push the tab SHALL re-read the tree at most once per 100 ms, scheduled by the first push and not moved by later ones, and apply it by id. While the Components tab is not the shown tab, or the panel is hidden, it SHALL instead mark the tree out of date and re-read it once when shown, and SHALL stop its pending ticker. When the count changed, the polite live region SHALL announce "Tree updated, N components." at most once per 2 s.

#### Scenario: if toggle updates the panel tree
- **WHEN** the panel shows the fixture tree and the host delivers a `tree-changed` batch followed by a snapshot without the `if` child
- **THEN** the `if` row loses its child row without the refresh button being pressed

#### Scenario: Manual end-to-end check
- **WHEN** a tester opens real DevTools on the fixture, opens the Aurelia panel and clicks the fixture's panel toggle button
- **THEN** the `if` child row disappears and reappears on the next click (manual checklist item)

#### Scenario: Inactive tab reads once on activation [unit]
- **GIVEN** the Timeline tab is shown
- **WHEN** three `tree-changed` pushes arrive and the user then shows Components
- **THEN** no tree read happens before the switch and exactly one after it

#### Scenario: Rows added while another tab is shown [e2e]
- **WHEN** Timeline is shown, 20 rows are added on the fixture and the user shows Components
- **THEN** the 20 new rows are in the tree

#### Scenario: Continuous pushes [unit]
- **WHEN** a `tree-changed` push arrives every 100 ms for 1 s while Components is shown
- **THEN** the tree is read at least 5 times during that second
