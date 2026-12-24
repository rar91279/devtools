## ADDED Requirements

### Requirement: Problems tab appears with the first problem
The Problems tab SHALL be the last tab, in its own group, and SHALL be left out until the frame has a problem. Once shown it SHALL stay until the page is left. It SHALL have no badge.

#### Scenario: First error [unit]
- **WHEN** the panel shows Components and the page throws
- **THEN** the tab list ends with Problems, the active tab and the focus do not change

#### Scenario: Clear [unit]
- **WHEN** the user clears the last problem
- **THEN** the tab stays until the page is left

### Requirement: When the panel reads problems
The panel SHALL read the problems once per page, follow the pushed errors, and read again when Problems is shown, without polling. Unregistered elements SHALL be read again after the first tree change of the page, and after later ones only while Overview or Problems is shown.

#### Scenario: Tree changes behind another tab [unit]
- **WHEN** Components is shown and the tree changes twice, more than 250 ms apart
- **THEN** the unregistered elements are read again once

## MODIFIED Requirements

### Requirement: Tabs the page can use
The panel SHALL render one `role=tablist` with Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router, Store, i18n, Validation, Plugins and Problems, in that order. It SHALL leave out Router or Store when no app of the frame has one, i18n without `au:i18n`, Validation without `au:validation`, and Plugins without a plugin panel, i18n or validation, and Problems without a problem. A tab SHALL be kept while its presence is unknown and it is active.

#### Scenario: v2 without plugins [unit]
- **WHEN** the panel is detected on Aurelia 2 without plugin panels, i18n or validation, with a router and a store
- **THEN** the tab list has Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router and Store, and Components is selected by default

#### Scenario: v1 [e2e]
- **WHEN** the panel is opened on the v1 fixture without `?plugin`
- **THEN** the tab list has Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router and Store in that order

#### Scenario: Plugin registers [e2e]
- **WHEN** the `?plugins` fixture registers a plugin panel, i18n and validation
- **THEN** the tab list ends with Router, Store, i18n, Validation and Plugins

#### Scenario: Only i18n [unit]
- **WHEN** `getPlugins()` lists `au:i18n` and no `au:validation` and no plugin panel
- **THEN** the tab list has i18n after Store, no Validation tab, and Plugins last

#### Scenario: i18n and Validation stay unknown [unit]
- **WHEN** `getPlugins()` has not answered yet and the active tab is Components
- **THEN** the tab list has no i18n and no Validation tab

#### Scenario: No router [e2e]
- **WHEN** the panel is opened on the v2 fixture with `?noRouter`
- **THEN** the tab list has no Router tab and Store is still listed

#### Scenario: One app with a store is enough [unit]
- **WHEN** `getApps()` returns two apps and only the first has a store and a router
- **THEN** Store and Router are listed
