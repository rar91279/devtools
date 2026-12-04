## MODIFIED Requirements

### Requirement: Feature tab list
The panel SHALL render one `role=tablist` containing the tabs Components, Timeline, Profiler, Router, Services, Store, Messaging and Plugins, in that order, each a `role=tab` controlling a `role=tabpanel` via `aria-controls`/`aria-labelledby`. The Profiler tab's title SHALL be "Profiler: how long components take to activate, deactivate and update while recording (Alt+[ / Alt+] to switch tabs)".

#### Scenario: Tabs are rendered
- **WHEN** `panel.html` loads with detection state "detected" on a page without plugin panels
- **THEN** `getByRole('tablist')` contains eight tabs with accessible names Components, Timeline, Profiler, Router, Services, Store, Messaging, Plugins
- **AND** exactly one tab has `aria-selected="true"`, and by default it is Components

#### Scenario: Plugins tab is always last
- **WHEN** the page has no plugin panel, or gains or loses one
- **THEN** the tab list keeps eight tabs and the last is Plugins
