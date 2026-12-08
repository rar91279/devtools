## ADDED Requirements

### Requirement: Aurelia 1 rows after the panel opens and after navigation
On an Aurelia 1 app, a component that exists when the panel opens, or that a router navigation creates after it opened, SHALL have its Components row within one tree refresh after the tree first shows, also when the app record appears after the panel's first tree read.

#### Scenario: Panel opened on a routed page [e2e]
- **WHEN** 25 fresh panels are opened on the Aurelia 1 fixture's `#/about`
- **THEN** every panel shows the `message-log` row within 3 s of the tree showing

#### Scenario: Navigation adds the row [e2e]
- **WHEN** 25 fresh panels are opened on the home page and the `about` router link is clicked
- **THEN** every panel shows the `message-log` row within 3 s of the click

#### Scenario: Row wait names its cause [e2e]
- **WHEN** an e2e wait for a component row times out
- **THEN** the test output holds the hook's tree ids and names, the app record versions and the tree-changed count before the test fails
