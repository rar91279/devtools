## ADDED Requirements

### Requirement: Tabs the page can use
The panel SHALL render one `role=tablist` with Components, Timeline, Profiler, Router, Services, Store, Messaging and Plugins, in that order, leaving out Profiler on Aurelia 1 pages and Plugins while the page has no plugin panel.

#### Scenario: v2 without plugins [unit]
- **WHEN** the panel is detected on Aurelia 2 without plugin panels
- **THEN** the tab list has Components, Timeline, Profiler, Router, Services, Store and Messaging, and Components is selected by default

#### Scenario: v1 [e2e]
- **WHEN** the panel is opened on the v1 fixture
- **THEN** no tab is named Profiler

#### Scenario: Plugin registers [e2e]
- **WHEN** the `?plugins` fixture registers a plugin panel
- **THEN** a Plugins tab appears last in the tab list

### Requirement: Fallback when a tab is left out
A remembered or requested tab that is left out SHALL fall back to Components. When the last plugin panel goes while Plugins is active, Components SHALL be selected and "Plugins tab closed: no plugin panels on this page" announced.

#### Scenario: Last plugin goes [unit]
- **WHEN** Plugins is active and the last plugin panel unregisters
- **THEN** Components is selected and the announcement is made

### Requirement: More tabs menu
When the available tabs do not fit the tab bar, the tabs that do not fit SHALL move, from the end, into a "»" button (`aria-label` and title "More tabs", `aria-haspopup="menu"`) whose menu lists them as `menuitemradio`. The active tab SHALL always stay in the bar. This SHALL be the only overflow mechanism at every width.

#### Scenario: Default width [e2e]
- **WHEN** the panel is 554 px wide on the v2 fixture
- **THEN** no tab label is clipped and every tab is either in the bar or in the "More tabs" menu

#### Scenario: Choosing from the menu [unit]
- **WHEN** the user chooses "Messaging" in the "More tabs" menu
- **THEN** the Messaging tab is selected and shown in the bar

### Requirement: Panel toolbar
The panel's `role=toolbar` "Panel actions" SHALL contain only the Pick button and the Settings button with the DevTools gear icon. Highlight on hover SHALL be changed in Settings or with Alt+H.

#### Scenario: Toolbar buttons [unit]
- **WHEN** the panel is detected
- **THEN** the "Panel actions" toolbar contains exactly "Pick a component on the page" and "Settings"

## REMOVED Requirements

### Requirement: Feature tab list
**Reason**: Replaced by "Tabs the page can use": dead-end tabs (Profiler on Aurelia 1, Plugins without plugins) are left out.
**Migration**: None for users; tests assert the new tab lists.

### Requirement: Narrow tab overflow
**Reason**: Replaced by the "More tabs" menu, which works at every width.
**Migration**: Below 400 px the user reaches tabs through "»".

### Requirement: Panel actions toolbar
**Reason**: Replaced by "Panel toolbar" without the hover-highlight toggle.
**Migration**: Settings > General "Highlight on hover" and Alt+H.

### Requirement: Aurelia 1 tabs are marked
**Reason**: The Profiler tab is left out on Aurelia 1 instead of marked.
**Migration**: None.
