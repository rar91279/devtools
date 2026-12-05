## ADDED Requirements

### Requirement: One name per action
Every jump to a component SHALL be labelled "Select in Components"; every jump to another Aurelia tab "Show in <Tab>"; the inspector's container icon SHALL be labelled "Show in Services" (title "Show this component's container in Services (Alt+S)") and the DI section button "Show in Services". Loading texts SHALL use the `…` character ("Loading routes…", "Loading services…"). List filter placeholders SHALL name what they filter ("Filter events", "Filter messages", "Filter subscribers", "Filter services", "Filter properties", "Filter actions"); tree search keeps "Find component" and "Find route". New copy SHALL follow the glossary in `docs/team/design-constraints.md` §10 Words.

#### Scenario: Profiler and Messaging use the same words [unit]
- **WHEN** the Profiler detail and a Messaging subscriber detail are rendered
- **THEN** both buttons read "Select in Components"

#### Scenario: No three-dot loading text [unit]
- **WHEN** the Router and Services tabs show their loading state
- **THEN** the texts are "Loading routes…" and "Loading services…"

### Requirement: One Clear shortcut
Ctrl+L (Cmd+L on macOS) SHALL clear the active tab's recording in the Timeline, Store, Messaging (Messages view) and Profiler (when not recording), outside text fields, through one `isClearShortcut` check in `src/shared/shortcuts.ts`. Inside a text field the key SHALL keep its default. The Store SHALL also accept Ctrl+K in this release. Clear buttons SHALL name Ctrl+L in their titles ("Clear timeline (Ctrl+L)", "Clear action log (Ctrl+L)", "Clear the message log (Ctrl+L)", "Clear the profile (Ctrl+L)").

#### Scenario: Store Ctrl+L [unit]
- **WHEN** the Store tab is active with actions and the user presses Ctrl+L
- **THEN** the action log is cleared

#### Scenario: Messaging Ctrl+L [e2e]
- **WHEN** the Messages view lists messages and the user presses Ctrl+L outside the filter
- **THEN** the list is empty and "Messages cleared" is announced; Ctrl+L inside the filter clears nothing

### Requirement: Aurelia 1 tabs are marked
On Aurelia 1 pages the Profiler tab SHALL show a muted "needs Aurelia 2" note (hidden below 720px, where the tab list scrolls) and the title "Profiler: needs Aurelia 2. This page runs Aurelia 1."; it stays in the tab list and keyboard order. Messaging works on Aurelia 1 and SHALL NOT be marked.

#### Scenario: v1 tab bar [e2e]
- **WHEN** the panel is opened on the v1 fixture
- **THEN** the Profiler tab reads "Profiler needs Aurelia 2" and Messaging has no note
