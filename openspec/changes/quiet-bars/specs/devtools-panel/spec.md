## MODIFIED Requirements

### Requirement: Version label only when known
The panel and pane headers SHALL show no Aurelia version; the Overview heading and Settings show it. The detection announcement SHALL stay "Aurelia <n> app detected", or "Aurelia app detected" when the version is unknown.

#### Scenario: Known version [unit]
- **WHEN** the shell is detected with version 2
- **THEN** neither the panel bar nor the Elements toolbar shows "Aurelia 2", and "Aurelia 2 app detected" is announced

#### Scenario: Unknown version [unit]
- **WHEN** the shell is detected without a version
- **THEN** "Aurelia app detected" is announced

### Requirement: App switcher
When the selected frame runs two or more Aurelia apps, the toolbar SHALL show an app switcher, reading "All apps ▾" while no app is picked and "<root name> ▾ 1 of 2" once one is. It SHALL open a menu with "All apps" and one item per app, each with its root name and one fact line, read when the menu opens. With one app there SHALL be none.

#### Scenario: One app [unit]
- **WHEN** `getApps()` answers one app
- **THEN** no switcher is rendered

#### Scenario: Two apps [unit]
- **WHEN** `getApps()` answers two apps whose roots are `app` and `second-app`
- **THEN** the switcher reads "All apps ▾", and its menu lists "All apps" checked, then `app` and `second-app`, each with a fact line, and the line "Scopes Components, Services and Messaging."

#### Scenario: Switcher in Chrome [e2e]
- **WHEN** the panel opens on the v2 and v1 fixtures with `?twoApps`, and again without it
- **THEN** the switcher is shown with `?twoApps` and absent without it

### Requirement: Status bar
The panel SHALL show one status bar (`<footer>` named "Status") under the tab panels, fed by the active tab: its totals, separated by a 1 px divider, in muted text, ellipsized with the full text in the title. It SHALL NOT be an `aria-live` region and SHALL NOT be rendered while Settings is open or without a tab bar; a tab with neither a total nor a Refresh SHALL have no bar. A tab SHALL NOT count what its list just shows.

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

### Requirement: One fact per status item
Each tab's status bar item SHALL hold one fact, and a secondary item that would read 0 SHALL be hidden. Components SHALL count custom attributes apart from components and without template controllers; Store SHALL count this page's actions apart from those kept from before a reload.

#### Scenario: Other tabs [unit]
- **WHEN** Messaging Subscribers lists channels and message types, Resources hides framework rows, and the Router shows History
- **THEN** Messaging has one item per group, Resources adds nothing for them, and the Router sub-tab reads "History" without a count

#### Scenario: Components counts [unit]
- **WHEN** the scope holds 20 custom elements, 2 custom attributes and 5 template controllers
- **THEN** the status items are "20 components" and "2 attributes"

#### Scenario: Store after a reload [unit]
- **WHEN** Preserve log keeps 4 actions from before a reload and 1 action follows it
- **THEN** the status items are "1 action" and "4 before reload"
