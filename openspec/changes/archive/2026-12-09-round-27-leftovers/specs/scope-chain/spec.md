## ADDED Requirements

### Requirement: Aurelia 1 with item from an Elements selection
On Aurelia 1, selecting an element inside a `with` view in the Elements panel SHALL show the `with` item's properties in the Elements pane, and Scope chain for that node SHALL start at the `with` frame.

#### Scenario: Element inside a with on the v1 fixture [e2e]
- **WHEN** the user selects `div.first-user` (`with.bind="users[0]"`) in the Elements panel on the Aurelia 1 fixture
- **THEN** the pane shows `name` with the first user's name and the first Scope chain frame reads `with.bind="users[0]"`
