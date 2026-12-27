## MODIFIED Requirements

### Requirement: State size
From 100 KB, the status bar SHALL give the selected state's JSON size as "State <size>" with the title "Largest: <key> <size>, …" for its three largest top-level keys (no title for an array or primitive state); below 100 KB, and while the state is not kept, it SHALL show no size. Sizes are whole "<n> KB" of 1,000 below 1 MB and "<n.n> MB" of 1,000,000 above. The state pane SHALL have no size line.

#### Scenario: Object state [unit]
- **WHEN** the state's JSON is 200,000 characters, of which `entities` is 150,000 and `ui` 3,000
- **THEN** the status bar has "State 200 KB" with the title starting "Largest: entities 150 KB, ui 3 KB"

#### Scenario: Array state [unit]
- **WHEN** the state is an array whose JSON is 200,000 characters
- **THEN** the status bar has "State 200 KB" without a title

#### Scenario: Small state [unit]
- **WHEN** the state's JSON is 2048 characters
- **THEN** the status bar has no "State" item and there is no `.store-size` element
