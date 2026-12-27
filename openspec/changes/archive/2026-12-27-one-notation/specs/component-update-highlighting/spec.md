## MODIFIED Requirements

### Requirement: Tree update count badge
While the setting is on, each Components tree row with a count of at least 1 SHALL show an "N updates" badge as its last badge ("9,999+ updates" above 9,999, "1 update" for one, exact number in the badge `title`, see Count badge names the last update in `component-tree-ui`). With the setting off no count badge SHALL show.

#### Scenario: Row shows the count [e2e]
- **WHEN** the setting is on and the user clicks counter `+` twice
- **THEN** the `counter` row shows "1 update" and then "2 updates", and its `aria-label` contains "updated 2 times"

#### Scenario: Narrow pane keeps the count [manual]
- **WHEN** the tree pane is narrower than 320 px
- **THEN** kind badges hide before the "N updates" badge
