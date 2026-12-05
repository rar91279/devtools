## ADDED Requirements

### Requirement: One name per action
Every jump to a component SHALL be labelled "Select in Components"; every jump to another Aurelia tab "Show in <Tab>"; the inspector's container icon SHALL be labelled "Show in Services" (title "Show this component's container in Services (Alt+S)") and the DI section button "Show in Services". Loading texts SHALL use the `…` character ("Loading routes…", "Loading services…"). List filter placeholders SHALL name what they filter ("Filter events", "Filter messages", "Filter subscribers", "Filter services", "Filter properties", "Filter actions"); tree search keeps "Find component" and "Find route".

#### Scenario: Profiler and Messaging use the same words [unit]
- **WHEN** the Profiler detail and a Messaging subscriber detail are rendered
- **THEN** both buttons read "Select in Components"

#### Scenario: No three-dot loading text [unit]
- **WHEN** the Router and Services tabs show their loading state
- **THEN** the texts are "Loading routes…" and "Loading services…"

### Requirement: One Clear shortcut
Ctrl+L (Cmd+L on macOS) SHALL clear the active tab's recording in the Timeline, Store, Messaging (Messages view) and Profiler, outside text fields. The Store SHALL also accept Ctrl+K in this release. Clear buttons SHALL name Ctrl+L in their titles.

#### Scenario: Store Ctrl+L [unit]
- **WHEN** the Store tab is active with actions and the user presses Ctrl+L
- **THEN** the action log is cleared

#### Scenario: Messaging Ctrl+L [e2e]
- **WHEN** the Messages view lists messages and the user presses Ctrl+L
- **THEN** the list is empty

### Requirement: Aurelia 1 tabs are marked
On Aurelia 1 pages the Profiler and Messaging tabs SHALL show a muted "needs Aurelia 2" note and the titles "Profiler: needs Aurelia 2. This page runs Aurelia 1." / "Messaging: needs Aurelia 2. This page runs Aurelia 1."; they stay in the tab list and keyboard order.

#### Scenario: v1 tab bar [e2e]
- **WHEN** the panel is opened on the v1 fixture
- **THEN** the Profiler and Messaging tabs show "needs Aurelia 2"
