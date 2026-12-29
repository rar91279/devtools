## ADDED Requirements

### Requirement: Show an action from the Timeline
A Store row of the page shown now SHALL offer "Show in Store" in the Timeline, titled "Show this action in the Store tab". It SHALL open the Store tab with the store and the action of that row selected and focused, and SHALL clear a filter that hides it. When the log no longer has the action, the panel SHALL announce "The Store log no longer has this action.". Rows from before a reload and of a loaded file SHALL not offer it. Aurelia 1 and Aurelia 2.

#### Scenario: Action shown [unit]
- **WHEN** a filter hides the action `increment` and "Show in Store" is pressed on its row
- **THEN** the filter is empty and the action is selected and focused

#### Scenario: Action gone [unit]
- **WHEN** the log no longer has the action
- **THEN** the announcement says so and the selection stays

## MODIFIED Requirements

### Requirement: Show an action in the Timeline
The selected action SHALL have a button "Show in Timeline" (`aria-label` "Show in Timeline: <action>") that opens the Timeline tab at the row of that action, or at the row nearest to its time when the Timeline holds none. Its title SHALL be "Show this action in the Timeline, or the event nearest to it". For the `@init` row, and when the Timeline has no row within a second of the action, the button SHALL not be rendered. Aurelia 1 (aurelia-store) and Aurelia 2 (@aurelia/state) alike.

#### Scenario: Action shown in the Timeline [e2e]
- **WHEN** the Timeline is recording, the user clicks the fixture's increment button, then selects the new action in the Store and activates "Show in Timeline"
- **THEN** the Timeline tab is active and its selected row is the Store row of that action

#### Scenario: Initial state [unit]
- **WHEN** the `@init` row is selected
- **THEN** there is no "Show in Timeline" button

#### Scenario: Nothing recorded [unit]
- **WHEN** the Timeline has no rows
- **THEN** there is no "Show in Timeline" button
