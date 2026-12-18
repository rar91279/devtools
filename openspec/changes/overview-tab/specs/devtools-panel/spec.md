## MODIFIED Requirements

### Requirement: Tabs the page can use
The panel SHALL render one `role=tablist` with Overview, Components, Timeline, Profiler, Memory, Router, Services, Resources, Store, Messaging and Plugins, in that order, leaving out Plugins while the page has no plugin panel.

#### Scenario: v2 without plugins [unit]
- **WHEN** the panel is detected on Aurelia 2 without plugin panels
- **THEN** the tab list has Overview, Components, Timeline, Profiler, Memory, Router, Services, Resources, Store and Messaging, and Components is selected by default

#### Scenario: v1 [e2e]
- **WHEN** the panel is opened on the v1 fixture
- **THEN** the tab list has a tab named Overview first, a tab named Profiler after Timeline and a tab named Resources after Services

#### Scenario: Plugin registers [e2e]
- **WHEN** the `?plugins` fixture registers a plugin panel
- **THEN** a Plugins tab appears last in the tab list
