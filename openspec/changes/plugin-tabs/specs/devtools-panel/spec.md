## MODIFIED Requirements

### Requirement: Tabs the page can use
The panel SHALL render one `role=tablist` with Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router, Store, i18n, Validation and Plugins, in that order, leaving out i18n while the page has no i18n service (`getPlugins()` lists no `au:i18n`), Validation while it has no validation registration (no `au:validation`), and Plugins while the page has no plugin panel. A left-out tab that is active SHALL stay until the plugin list is known.

#### Scenario: v2 without plugins [unit]
- **WHEN** the panel is detected on Aurelia 2 without plugin panels, i18n or validation
- **THEN** the tab list has Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router and Store, and Components is selected by default

#### Scenario: v1 [e2e]
- **WHEN** the panel is opened on the v1 fixture without `?plugin`
- **THEN** the tab list has Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router and Store in that order

#### Scenario: Plugin registers [e2e]
- **WHEN** the `?plugins` fixture registers a plugin panel, i18n and validation
- **THEN** the tab list ends with Router, Store, i18n, Validation and Plugins

#### Scenario: Only i18n [unit]
- **WHEN** `getPlugins()` lists `au:i18n` and no `au:validation`
- **THEN** the tab list has i18n after Store and no Validation tab

### Requirement: Tab groups
Each panel tab SHALL belong to one group: Overview; Inspect (Components, Services, Resources); Performance (Timeline, Messaging, Profiler, Memory); App state (Router, Store, i18n, Validation); Plugins. Among the tabs shown in the bar, a tab whose group differs from the tab shown before it, other than the first shown tab, SHALL start with a 1 px `--divider` line inside its own padding.

#### Scenario: Lines at full width [unit]
- **WHEN** the panel is detected on Aurelia 2 without plugin panels and every tab fits
- **THEN** exactly Components, Timeline and Router carry the group-start mark

#### Scenario: Line next to an active tab from a later group [unit]
- **WHEN** the shown tabs are Overview, Components, Services, Resources, Timeline and Store, with Store active and the others in the "More tabs" menu
- **THEN** Components, Timeline and Store carry the group-start mark

#### Scenario: Messaging in Performance [unit]
- **WHEN** every tab fits
- **THEN** Messaging is between Timeline and Profiler and carries no group-start mark

#### Scenario: No width cost [e2e]
- **WHEN** the panel is 554 px wide on the v2 fixture without `?plugins`
- **THEN** every tab is either in the bar or in the "More tabs" menu, the bar's tabs are a prefix of the tab order, and the group lines add no width compared with the same order without them

### Requirement: Group lines stay visual
The group lines SHALL add no width, no text, no role and no accessible name. Group names SHALL NOT be shown in the panel. In the "More tabs" menu an item whose group differs from the item before it, other than the first, SHALL be preceded by a non-focusable `role=separator` line.

#### Scenario: Not announced [unit]
- **WHEN** the tab list is rendered
- **THEN** it owns only elements with `role=tab`, and each tab's accessible name is its label

#### Scenario: Lines in the More tabs menu [unit]
- **WHEN** the menu holds Profiler, Memory, Router and Store
- **THEN** one `role=separator` sits between Memory and Router, none before Profiler, and ArrowDown from Memory focuses Router

### Requirement: Fallback when a tab is left out
A remembered or requested tab that is left out SHALL fall back to Components. When the last plugin panel goes while Plugins is active, Components SHALL be selected and "Plugins tab closed: no plugin panels on this page" announced. When i18n or validation goes while its tab is active (a new document without it), Components SHALL be selected and "i18n tab closed: no i18n on this page" or "Validation tab closed: no validation on this page" announced.

#### Scenario: Last plugin goes [unit]
- **WHEN** Plugins is active and the last plugin panel unregisters
- **THEN** Components is selected and the announcement is made

#### Scenario: i18n goes [unit]
- **WHEN** i18n is active and a new document loads whose `getPlugins()` lists no `au:i18n`
- **THEN** Components is selected and "i18n tab closed: no i18n on this page" is announced

#### Scenario: Remembered plugin tab [unit]
- **WHEN** the remembered tab is `validation` and the page has no validation
- **THEN** Components is selected

### Requirement: Memory tab in the tab list
The tab list SHALL include "Memory" directly after "Profiler", on Aurelia 1 and 2 pages.

#### Scenario: v2 [unit]
- **WHEN** the panel is detected on Aurelia 2
- **THEN** the tab list has Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router and Store in that order

#### Scenario: v1 [unit]
- **WHEN** the panel is detected on Aurelia 1
- **THEN** the tab list has Memory after Profiler
