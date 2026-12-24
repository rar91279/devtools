## RENAMED Requirements
- FROM: `### Requirement: Match counts in the status bar`
- TO: `### Requirement: Match counts in the search row`

## MODIFIED Requirements
### Requirement: Status bar
The panel SHALL show one status bar (`<footer>` named "Status") under the tab panels, fed by the active tab: its totals, separated by a 1 px divider, in muted text, ellipsized with the full text in the title. It SHALL NOT be an `aria-live` region and SHALL NOT be rendered while Settings is open or without a tab bar; every tab SHALL render it, also at zero.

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

### Requirement: Match counts in the search row
While a search or filter has text, its search row SHALL show "N matches", or "k of N" once the user has stepped in a step-through search (Components, Router routes), followed by the previous and next buttons where the search steps. The status bar SHALL NOT repeat the count. The input's `aria-describedby` SHALL name the count's element, and the panel SHALL announce "N matches" (throttled) once the filter settles and "Match k of N: <name>" on each step.

#### Scenario: Before and after a step [unit]
- **WHEN** the Components search matches 2 rows, then the user presses Enter
- **THEN** the count in the search row reads "2 matches", then "1 of 2", the status bar holds no match count,, and "Match 1 of 2: <name>" is announced

#### Scenario: Described by the count [unit]
- **WHEN** the Services filter has text
- **THEN** the filter input's `aria-describedby` is the id of the count in its search row and that element's text is the match count

### Requirement: Status bar at narrow width
Below a 360 px panel width (container query) the status bar SHALL show only its first item and the active tab's Refresh; the hidden items' text SHALL be in the bar's title. The panel SHALL have no horizontal scroll.

#### Scenario: Narrow dock [e2e]
- **WHEN** the panel is 340 px wide with a Components search that matches
- **THEN** the count stands in the search row, only the first total and "Refresh components" are visible in the status bar and `scrollWidth <= clientWidth`

### Requirement: One filter field
Every tab list filter SHALL be a search row (`ui-theme` "One search row above every tree and list") with the `.*` regex toggle (see `ui-theme` "Filter regular expression toggle"), a 150 ms debounce, the match announcement of "Match counts in the search row", Ctrl/Cmd+F to focus it, Esc to clear it, and Esc in an empty field to move focus to the list's tab stop.

#### Scenario: Esc twice [unit]
- **WHEN** the Resources filter holds "user" and the user presses Esc twice
- **THEN** the first Esc empties it and the second moves focus to the resource list's tab stop

### Requirement: Recording toolbar order
Recording toolbars SHALL use the order Record, Reload and…, Clear, then Save, Load, Compare, with the filter in the search row above the list, and the shortcuts Ctrl+E (Record), Ctrl+Shift+E (Reload and…) and Ctrl+L (Clear), each in `aria-keyshortcuts`, the title and the Keyboard shortcuts list.

#### Scenario: Profiler and Memory keys [unit]
- **WHEN** the Profiler and the Memory tab are rendered
- **THEN** Profiler Record, Reload and profile and Clear have `Control+E`, `Control+Shift+E` and `Control+L`, and Memory Record creations and Clear have `Control+E` and `Control+L`
