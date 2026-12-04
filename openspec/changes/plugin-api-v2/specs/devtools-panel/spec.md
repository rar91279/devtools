## MODIFIED Requirements

### Requirement: Feature tab list
The panel SHALL render one `role=tablist` containing the tabs Components, Timeline, Profiler, Router, Services, Store and Messaging, in that order, followed by a Plugins tab only while at least one plugin panel exists, each a `role=tab` controlling a `role=tabpanel` via `aria-controls`/`aria-labelledby`.

#### Scenario: Tabs are rendered
- **WHEN** `panel.html` loads with detection state "detected" on a page without plugin panels
- **THEN** `getByRole('tablist')` contains seven tabs with accessible names Components, Timeline, Profiler, Router, Services, Store, Messaging
- **AND** exactly one tab has `aria-selected="true"`, and by default it is Components

#### Scenario: Plugins tab is last when present
- **WHEN** the page has at least one plugin panel
- **THEN** the tab list has eight tabs and the last is Plugins
