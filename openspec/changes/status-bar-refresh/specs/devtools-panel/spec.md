## ADDED Requirements

### Requirement: Refresh in the status bar
The status bar SHALL end with the active tab's Refresh (the shared `refresh-button`) when the tab reads data from the page, and that tab's toolbar SHALL hold none. Timeline, Profiler and Memory SHALL have no Refresh.

#### Scenario: Refresh of the active tab [unit]
- **WHEN** the Services tab is active, then the Store tab
- **THEN** the status bar's last button is "Refresh services", then "Refresh store state", and neither tab's toolbar holds a Refresh button

#### Scenario: No Refresh on recorders [unit]
- **WHEN** the Timeline, Profiler or Memory tab is active
- **THEN** the status bar holds no Refresh button

## MODIFIED Requirements

### Requirement: Status bar
The panel SHALL show one status bar (`<footer>` named "Status") under the tab panels, fed by the active tab: its match item first while its search or filter has text, then its totals, separated by a 1 px divider, in muted text, ellipsized with the full text in the title. It SHALL NOT be an `aria-live` region and SHALL NOT be rendered while Settings is open or without a tab bar; every tab SHALL render it, also at zero.

#### Scenario: Totals of the active tab [unit]
- **WHEN** the Timeline tab is active with 12 events kept and no filter
- **THEN** the status bar reads "12 events" and switching to Components shows that tab's component count instead

#### Scenario: Plugins bar [unit]
- **WHEN** the Plugins tab is active with 3 panels
- **THEN** the status bar reads "3 panels" and holds "Refresh plugin data"

#### Scenario: No bar without stats [unit]
- **WHEN** Settings is open
- **THEN** no element named "Status" is rendered

#### Scenario: Not a live region [unit]
- **WHEN** the status bar is rendered
- **THEN** neither it nor any ancestor below the panel root has `aria-live`

### Requirement: Status bar at narrow width
Below a 360 px panel width (container query) the status bar SHALL show only its first item and the active tab's Refresh; the hidden items' text SHALL be in the bar's title. The panel SHALL have no horizontal scroll.

#### Scenario: Narrow dock [e2e]
- **WHEN** the panel is 340 px wide with a Components search that matches
- **THEN** only the match item and "Refresh components" are visible in the status bar and `scrollWidth <= clientWidth`
