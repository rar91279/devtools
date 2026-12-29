## MODIFIED Requirements

### Requirement: Status bar
The panel SHALL have one status bar (`<footer>` named "Status") under the tab panels, fed by the active tab: its totals, separated by a 1 px divider, muted, cut with the full text in the title. It SHALL NOT be an `aria-live` region and SHALL NOT be rendered while Settings is open or without a tab bar; without a total, a Refresh and an editor message there SHALL be no bar. A tab SHALL NOT count what its list just shows.

#### Scenario: Totals of the active tab [unit]
- **WHEN** the Timeline tab is active with 12 events kept and no filter
- **THEN** the status bar reads "12 events" and switching to Components shows that tab's component count instead

#### Scenario: Plugins bar [unit]
- **WHEN** the Plugins tab is active with 3 panels
- **THEN** the status bar holds "Refresh plugin data" and no count

#### Scenario: No bar without stats [unit]
- **WHEN** Settings is open
- **THEN** no element named "Status" is rendered

#### Scenario: Not a live region [unit]
- **WHEN** the status bar is rendered
- **THEN** neither it nor any ancestor below the panel root has `aria-live`

#### Scenario: Nothing to say [unit]
- **WHEN** the Profiler is active
- **THEN** no element named "Status" is rendered
