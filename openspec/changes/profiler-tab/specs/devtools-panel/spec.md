## MODIFIED Requirements

### Requirement: Feature tab list
The panel SHALL render one `role=tablist` containing exactly the tabs Components, Timeline, Profiler, Router, Services, Store and Messaging, in that order (roadmap #2 A1, roadmap #7 `message-bus-tab`, round 6 `profiler-tab`), each a `role=tab` controlling a `role=tabpanel` via `aria-controls`/`aria-labelledby`. The Profiler tab's title SHALL be "Profiler: how long components take to activate, deactivate and update while recording (Alt+[ / Alt+] to switch tabs)".

#### Scenario: Tabs are rendered
- **WHEN** `panel.html` loads with detection state "detected"
- **THEN** `getByRole('tablist')` contains seven tabs with accessible names Components, Timeline, Profiler, Router, Services, Store, Messaging
- **AND** exactly one tab has `aria-selected="true"`, and by default it is Components
